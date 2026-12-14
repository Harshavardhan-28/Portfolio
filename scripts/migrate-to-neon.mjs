// Moves the portfolio's JSON content and images into Neon (Postgres + Object
// Storage) on the branch named by NEON_BRANCH.
//
//   npm run db:migrate
//   (= node --env-file=.env.local scripts/migrate-to-neon.mjs)
//
// Steps, all idempotent (a second run uploads nothing and changes no rows):
//   1. apply db/migrations/*.sql over the direct (unpooled) connection;
//   2. upload every file under public/images/{projects,hackathon,socials} that
//      is missing from the `images` bucket (or whose size differs), keyed by its
//      path under public/images/, and record a `media` row for it;
//   3. upsert projects, achievements and the social photos, rewriting image
//      paths from /images/<key> to /media/<key>.
//
// NOTE: step 3 overwrites rows with the JSON content. Once content is edited
// in the admin dashboard, the JSON files are stale, so the script refuses to
// run when the branch already has content rows unless you pass --force
// (`npm run db:migrate -- --force`). For schema changes use `npm run db:schema`.
//
// Never prints secrets: only the branch name, counts and file paths.

import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { S3Client, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");
const IMAGES = path.join(PUBLIC, "images");
const UPLOAD_DIRS = ["projects", "hackathon", "socials"];
const BUCKET = "images";
const CACHE_CONTROL = "public, max-age=31536000, immutable";

// Social gallery, in fan order (left to right) — copied from the array that was
// hardcoded in components/SocialGallery.tsx.
const SOCIAL_PHOTOS = [
  "/images/socials/ethmumbai-portrait.jpg",
  "/images/socials/river-portrait.jpg",
  "/images/socials/sunrise-trek.jpg",
  "/images/socials/social-card.JPG",
  "/images/socials/beach-portrait.jpg",
  "/images/socials/trek.jpg",
];

const CONTENT_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".heic": "image/heic",
};

const contentTypeOf = (file) =>
  CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";

/** "/images/projects/x.png" -> "projects/x.png" */
const keyOf = (sitePath) => sitePath.replace(/^\/images\//, "");
/** "/images/projects/x.png" -> "/media/projects/x.png" */
const toMedia = (p) => (p == null ? p : p.replace(/^\/images\//, "/media/"));
const mapArr = (a) => (a == null ? null : a.map(toMedia));
const mapCaptions = (m) =>
  m == null ? null : Object.fromEntries(Object.entries(m).map(([k, v]) => [toMedia(k), v]));

// --- image dimensions (header parsing only; no image library) ---------------

function imageSize(buf, type) {
  try {
    if (type === "image/png" && buf.readUInt32BE(12) === 0x49484452) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if (type === "image/jpeg") {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        if (marker === 0xff) { i++; continue; }
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
        const len = buf.readUInt16BE(i + 2);
        // SOF0..SOF15, excluding DHT (C4), JPG (C8), DAC (CC)
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        }
        i += 2 + len;
      }
    }
    if (type === "image/webp" && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8X") return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    }
  } catch {
    // fall through: unknown dimensions
  }
  return { width: null, height: null };
}

// --- helpers ----------------------------------------------------------------

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue; // .DS_Store, .gitkeep
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

async function listBucket(s3) {
  const objects = new Map();
  let token;
  do {
    const res = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, ContinuationToken: token }));
    for (const o of res.Contents ?? []) objects.set(o.Key, o.Size);
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return objects;
}

/** Every image path a piece of JSON content refers to. */
function referencedPaths(projects, achievements) {
  const refs = new Set(SOCIAL_PHOTOS);
  const add = (p) => p && refs.add(p);
  for (const p of projects) {
    add(p.image);
    add(p.logo);
    (p.gallery ?? []).forEach(add);
    (p.architecture ?? []).forEach(add);
    Object.keys(p.galleryCaptions ?? {}).forEach(add);
    Object.keys(p.architectureCaptions ?? {}).forEach(add);
  }
  for (const a of achievements) {
    add(a.image);
    add(a.previewImage);
    (a.gallery ?? []).forEach(add);
    Object.keys(a.galleryCaptions ?? {}).forEach(add);
  }
  return [...refs];
}

/**
 * Upsert `row` into `table`; only rewrites (and bumps updated_at on) a row
 * whose content actually differs. Returns "inserted" | "updated" | "unchanged".
 */
async function upsert(db, table, conflictCol, row) {
  const cols = Object.keys(row);
  const values = cols.map((c) => row[c]);
  const placeholders = cols.map((_, i) => `$${i + 1}`);
  const updatable = cols.filter((c) => c !== conflictCol);
  const sql = `
    insert into ${table} (${cols.join(", ")})
    values (${placeholders.join(", ")})
    on conflict (${conflictCol}) do update set
      ${updatable.map((c) => `${c} = excluded.${c}`).join(",\n      ")},
      updated_at = now()
    where (${updatable.map((c) => `${table}.${c}`).join(", ")})
      is distinct from (${updatable.map((c) => `excluded.${c}`).join(", ")})
    returning (xmax = 0) as inserted`;
  const res = await db.query(sql, values);
  if (res.rowCount === 0) return "unchanged";
  return res.rows[0].inserted ? "inserted" : "updated";
}

const tally = () => ({ inserted: 0, updated: 0, unchanged: 0 });
const fmt = (t) => `${t.inserted} inserted, ${t.updated} updated, ${t.unchanged} unchanged`;

// --- main -------------------------------------------------------------------

async function main() {
  const branch = process.env.NEON_BRANCH;
  if (!branch) {
    throw new Error("NEON_BRANCH is not set. Run with --env-file pointing at the branch's env (e.g. .env.local).");
  }
  const dbUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL_UNPOOLED (or DATABASE_URL) is not set.");
  for (const v of ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_ENDPOINT_URL_S3", "AWS_REGION"]) {
    if (!process.env[v]) throw new Error(`${v} is not set.`);
  }
  console.log(`Neon branch: ${branch}`);
  if (!process.env.DATABASE_URL_UNPOOLED) console.log("warning: DATABASE_URL_UNPOOLED not set; using the pooled DATABASE_URL");

  const projects = JSON.parse(await readFile(path.join(ROOT, "data/projects.json"), "utf8"));
  const achievements = JSON.parse(await readFile(path.join(ROOT, "data/achievements.json"), "utf8"));

  // Reference check: every image path the content uses must exist on disk.
  const refs = referencedPaths(projects, achievements);
  const badRefs = refs.filter((p) => !p.startsWith("/images/"));
  if (badRefs.length) throw new Error(`Image paths outside /images/: ${badRefs.join(", ")}`);
  const missing = [];
  for (const ref of refs) {
    try {
      await stat(path.join(PUBLIC, ref));
    } catch {
      missing.push(ref);
    }
  }

  const s3 = new S3Client({
    forcePathStyle: true, // Neon Object Storage requires path-style addressing
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    region: process.env.AWS_REGION,
  });
  // pg already treats sslmode=require as verify-full; say so explicitly to
  // keep its deprecation warning out of the output.
  const db = new pg.Client({ connectionString: dbUrl.replace(/sslmode=require\b/, "sslmode=verify-full") });
  await db.connect();

  try {
    // 0. Refuse to overwrite dashboard-edited content. Content now lives in
    // the database and is edited in /dashboard; re-importing the JSON would
    // replace it. Schema changes alone: `npm run db:schema`.
    let existing = 0;
    for (const table of ["projects", "achievements", "photos"]) {
      const [{ present }] = (await db.query(`select to_regclass($1) is not null as present`, [table])).rows;
      if (present) existing += (await db.query(`select count(*)::int as n from ${table}`)).rows[0].n;
    }
    if (existing > 0 && !process.argv.includes("--force")) {
      throw new Error(
        `branch "${branch}" already has ${existing} content row(s) (projects/achievements/photos). ` +
          "This script would overwrite them with data/*.json. For schema changes only, run `npm run db:schema`. " +
          "To reset this branch's content to the JSON on purpose, re-run with --force.",
      );
    }

    // 1. Schema
    const migrationsDir = path.join(ROOT, "db/migrations");
    const migrations = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
    for (const file of migrations) {
      await db.query(await readFile(path.join(migrationsDir, file), "utf8"));
    }

    // 2. Images
    const files = (await Promise.all(UPLOAD_DIRS.map((d) => walk(path.join(IMAGES, d))))).flat().sort();
    const inBucket = await listBucket(s3);
    let uploaded = 0;
    let skipped = 0;
    const media = tally();
    for (const file of files) {
      const key = path.relative(IMAGES, file).split(path.sep).join("/");
      const body = await readFile(file);
      const contentType = contentTypeOf(file);
      if (inBucket.get(key) === body.length) {
        skipped++;
      } else {
        await s3.send(
          new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: contentType, CacheControl: CACHE_CONTROL }),
        );
        uploaded++;
      }
      const { width, height } = imageSize(body, contentType);
      const res = await db.query(
        `insert into media (key, content_type, bytes, width, height) values ($1, $2, $3, $4, $5)
         on conflict (key) do update set content_type = excluded.content_type, bytes = excluded.bytes,
           width = excluded.width, height = excluded.height
         where (media.content_type, media.bytes, media.width, media.height)
           is distinct from (excluded.content_type, excluded.bytes, excluded.width, excluded.height)
         returning (xmax = 0) as inserted`,
        [key, contentType, body.length, width, height],
      );
      media[res.rowCount === 0 ? "unchanged" : res.rows[0].inserted ? "inserted" : "updated"]++;
    }

    // Every referenced image must now be in the bucket.
    const afterUpload = await listBucket(s3);
    const notInBucket = refs.filter((r) => !afterUpload.has(keyOf(r)));
    const refKeys = new Set(refs.map(keyOf));
    const unreferenced = files
      .map((f) => path.relative(IMAGES, f).split(path.sep).join("/"))
      .filter((k) => !refKeys.has(k));

    // 3. Content (one transaction: all or nothing)
    const projectStats = tally();
    const achievementStats = tally();
    const photoStats = tally();
    await db.query("begin");
    try {
      for (const [i, p] of projects.entries()) {
        const r = await upsert(db, "projects", "slug", {
          slug: p.slug,
          title: p.title,
          tagline: p.tagline ?? "",
          category: p.category ?? "",
          tags: p.tags ?? [],
          image: toMedia(p.image ?? null),
          logo: toMedia(p.logo ?? null),
          logo_fit: p.logoFit ?? null,
          summary: p.summary ?? "",
          description: p.description ?? [],
          gallery: mapArr(p.gallery ?? null),
          gallery_captions: mapCaptions(p.galleryCaptions ?? null),
          architecture: mapArr(p.architecture ?? null),
          architecture_captions: mapCaptions(p.architectureCaptions ?? null),
          github_url: p.githubUrl ?? null,
          live_url: p.liveUrl ?? null,
          youtube_url: p.youtubeUrl ?? null,
          whitepaper_url: p.whitepaperUrl ?? null,
          position: i,
        });
        projectStats[r]++;
      }
      for (const [i, a] of achievements.entries()) {
        const r = await upsert(db, "achievements", "slug", {
          slug: a.slug,
          title: a.title,
          tag: a.tag ?? "",
          date: a.date ?? "",
          location: a.location ?? null,
          image: toMedia(a.image),
          hero_position: a.heroPosition ?? null,
          preview_image: toMedia(a.previewImage ?? null),
          preview_position: a.previewPosition ?? null,
          gallery: mapArr(a.gallery ?? null),
          gallery_captions: mapCaptions(a.galleryCaptions ?? null),
          summary: a.summary ?? "",
          body: a.body ?? [],
          facts: a.facts ?? null,
          repo_url: a.repoUrl ?? null,
          project_slug: a.projectSlug ?? null,
          external_url: a.externalUrl ?? null,
          position: i,
        });
        achievementStats[r]++;
      }
      for (const [i, src] of SOCIAL_PHOTOS.entries()) {
        // alt '' = the component's default ("Social photo N").
        const r = await upsert(db, "photos", "src", { src: toMedia(src), alt: "", position: i });
        photoStats[r]++;
      }
      await db.query("commit");
    } catch (err) {
      await db.query("rollback");
      throw err;
    }

    const counts = (
      await db.query(
        `select (select count(*) from projects) as projects, (select count(*) from achievements) as achievements,
                (select count(*) from photos) as photos, (select count(*) from media) as media`,
      )
    ).rows[0];

    console.log(`schema:       ${migrations.length} migration file(s) applied`);
    console.log(`images:       ${files.length} local files, ${uploaded} uploaded, ${skipped} already in bucket; bucket now holds ${afterUpload.size} objects`);
    console.log(`media rows:   ${fmt(media)}`);
    console.log(`projects:     ${fmt(projectStats)}`);
    console.log(`achievements: ${fmt(achievementStats)}`);
    console.log(`photos:       ${fmt(photoStats)}`);
    console.log(`row counts:   projects=${counts.projects} achievements=${counts.achievements} photos=${counts.photos} media=${counts.media}`);
    console.log(`references:   ${refs.length} image paths referenced, ${missing.length} missing on disk, ${notInBucket.length} missing from bucket`);
    for (const m of missing) console.log(`  missing on disk: ${m}`);
    for (const m of notInBucket) console.log(`  missing from bucket: ${m}`);
    console.log(`unreferenced: ${unreferenced.length} file(s) uploaded but not referenced by any content`);
    for (const u of unreferenced) console.log(`  ${u}`);

    if (missing.length || notInBucket.length) {
      throw new Error("Some referenced images are missing (see above).");
    }
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  // Error messages from pg / the S3 SDK do not include connection strings or keys.
  console.error(`migrate-to-neon failed: ${err?.message ?? err}`);
  process.exit(1);
});
