import "server-only";
import { query, transaction, type Tx } from "@/lib/db";
import { pathFromKey } from "@/lib/storage";
import type { AchievementFacts } from "@/lib/achievements";
import { stateOf, type ListRow, type MediaItem, type MediaUsage, type PhotoRow } from "@/lib/admin/types";

// Reads (and a few shared writes) for the dashboard. Callers must have checked
// the session (requireAdmin) before calling any of these.

const iso = (d: Date | string) => new Date(d).toISOString();

// --- projects -----------------------------------------------------------------

export async function listProjects(): Promise<ListRow[]> {
  const rows = await query<{
    slug: string; title: string; image: string | null; category: string; updated_at: Date;
    status: string; published_at: Date | null; has_draft: boolean;
  }>(
    `select slug, title, image, category, updated_at, status, published_at, draft is not null as has_draft
       from projects order by position, slug`,
  );
  return rows.map((r) => ({
    id: r.slug,
    title: r.title,
    image: r.image,
    fact: r.category || "No category",
    updatedAt: iso(r.updated_at),
    publicHref: `/projects/${r.slug}`,
    editHref: `/dashboard/projects/${r.slug}`,
    state: stateOf(r.status, r.published_at),
    hasDraft: r.has_draft,
  }));
}

export async function projectCategories(): Promise<string[]> {
  const rows = await query<{ category: string }>(
    `select distinct category from projects where category <> '' order by category`,
  );
  return rows.map((r) => r.category);
}

/** Every project (hidden ones too) for the hackathon form's "Linked project" select. */
export async function projectOptions(): Promise<{ slug: string; title: string; status: string }[]> {
  return query(`select slug, title, status from projects order by position, slug`);
}

// --- achievements -------------------------------------------------------------

export async function listAchievements(): Promise<ListRow[]> {
  const rows = await query<{
    slug: string; title: string; image: string | null; preview_image: string | null; date: string;
    facts: AchievementFacts | null; updated_at: Date; status: string; published_at: Date | null; has_draft: boolean;
  }>(
    `select slug, title, image, preview_image, date, facts, updated_at, status, published_at, draft is not null as has_draft
       from achievements order by position, slug`,
  );
  return rows.map((r) => ({
    id: r.slug,
    title: r.title,
    image: r.preview_image ?? r.image,
    fact: [r.facts?.result ?? "Participant", r.date].filter(Boolean).join(" · "),
    updatedAt: iso(r.updated_at),
    publicHref: `/achievements/${r.slug}`,
    editHref: `/dashboard/hackathons/${r.slug}`,
    state: stateOf(r.status, r.published_at),
    hasDraft: r.has_draft,
  }));
}

// --- photos -------------------------------------------------------------------

export async function listPhotos(): Promise<PhotoRow[]> {
  const rows = await query<{ id: number; src: string; alt: string; updated_at: Date }>(
    `select id, src, alt, updated_at from photos order by position, id`,
  );
  return rows.map((r) => ({ id: r.id, src: r.src, alt: r.alt, updatedAt: iso(r.updated_at) }));
}

// --- media --------------------------------------------------------------------

export async function listMedia(): Promise<MediaItem[]> {
  const rows = await query<{
    key: string; content_type: string; bytes: number; width: number | null; height: number | null; created_at: Date;
  }>(`select key, content_type, bytes, width, height, created_at from media order by created_at desc, key`);
  return rows.map(toMediaItem);
}

export const toMediaItem = (r: {
  key: string; content_type: string; bytes: number; width: number | null; height: number | null; created_at: Date;
}): MediaItem => ({
  key: r.key,
  path: pathFromKey(r.key),
  contentType: r.content_type,
  bytes: r.bytes,
  width: r.width,
  height: r.height,
  createdAt: iso(r.created_at),
});

/** Every row that references each image path (cover, logo, galleries, caption keys, photos). */
export async function mediaUsage(db: Tx = query): Promise<Map<string, MediaUsage[]>> {
  // Sequential: `db` may be a single transaction connection.
  type P = {
    slug: string; title: string; image: string | null; logo: string | null; gallery: string[] | null;
    architecture: string[] | null; gallery_captions: Record<string, string> | null;
    architecture_captions: Record<string, string> | null; draft: P | null;
  };
  type A = {
    slug: string; title: string; image: string | null; preview_image: string | null; gallery: string[] | null;
    gallery_captions: Record<string, string> | null; draft: A | null;
  };
  const projects = await db<P>(
    `select slug, title, image, logo, gallery, architecture, gallery_captions, architecture_captions, draft from projects`,
  );
  const achievements = await db<A>(`select slug, title, image, preview_image, gallery, gallery_captions, draft from achievements`);
  const photos = await db<{ id: number; src: string; alt: string }>(`select id, src, alt from photos`);
  const map = new Map<string, MediaUsage[]>();
  const add = (path: string | null | undefined, u: MediaUsage) => {
    if (!path) return;
    const list = map.get(path) ?? [];
    if (!list.some((x) => x.kind === u.kind && x.id === u.id && x.field === u.field)) list.push(u);
    map.set(path, list);
  };
  // Pending drafts count as references too: deleting an image a draft uses would break it on publish.
  for (const live of projects) {
    for (const [p, suffix] of [[live, ""], [live.draft, " (unpublished draft)"]] as const) {
      if (!p) continue;
      const u = (field: string): MediaUsage => ({ kind: "project", id: live.slug, title: live.title, field: field + suffix, href: `/dashboard/projects/${live.slug}` });
      add(p.image, u("cover image"));
      add(p.logo, u("logo"));
      for (const g of [...(p.gallery ?? []), ...Object.keys(p.gallery_captions ?? {})]) add(g, u("gallery"));
      for (const g of [...(p.architecture ?? []), ...Object.keys(p.architecture_captions ?? {})]) add(g, u("architecture"));
    }
  }
  for (const live of achievements) {
    for (const [a, suffix] of [[live, ""], [live.draft, " (unpublished draft)"]] as const) {
      if (!a) continue;
      const u = (field: string): MediaUsage => ({ kind: "hackathon", id: live.slug, title: live.title, field: field + suffix, href: `/dashboard/hackathons/${live.slug}` });
      add(a.image, u("hero image"));
      add(a.preview_image, u("preview image"));
      for (const g of [...(a.gallery ?? []), ...Object.keys(a.gallery_captions ?? {})]) add(g, u("gallery"));
    }
  }
  for (const ph of photos) {
    add(ph.src, { kind: "photo", id: String(ph.id), title: ph.alt || `Photo #${ph.id}`, field: "social gallery", href: "/dashboard/photos" });
  }
  return map;
}

// --- overview -----------------------------------------------------------------

export async function overview() {
  const [counts] = await query<{
    projects: number; achievements: number; photos: number; media: number; bytes: number;
    projects_hidden: number; projects_draft: number; projects_pending: number;
    achievements_hidden: number; achievements_draft: number; achievements_pending: number;
  }>(
    `select (select count(*)::int from projects) projects, (select count(*)::int from achievements) achievements,
            (select count(*)::int from photos) photos, (select count(*)::int from media) media,
            (select coalesce(sum(bytes), 0)::bigint from media)::float8 bytes,
            (select count(*)::int from projects where status = 'hidden' and published_at is not null) projects_hidden,
            (select count(*)::int from projects where status = 'hidden' and published_at is null) projects_draft,
            (select count(*)::int from projects where draft is not null) projects_pending,
            (select count(*)::int from achievements where status = 'hidden' and published_at is not null) achievements_hidden,
            (select count(*)::int from achievements where status = 'hidden' and published_at is null) achievements_draft,
            (select count(*)::int from achievements where draft is not null) achievements_pending`,
  );
  const recent = await query<{ kind: string; id: string; title: string; updated_at: Date }>(
    `select * from (
       select 'project' kind, slug id, title, updated_at from projects
       union all select 'hackathon', slug, title, updated_at from achievements
       union all select 'photo', id::text, coalesce(nullif(alt, ''), 'Photo #' || id), updated_at from photos
     ) x order by updated_at desc limit 6`,
  );
  return {
    counts,
    recent: recent.map((r) => ({
      kind: r.kind,
      title: r.title,
      updatedAt: iso(r.updated_at),
      href: r.kind === "project" ? `/dashboard/projects/${r.id}` : r.kind === "hackathon" ? `/dashboard/hackathons/${r.id}` : "/dashboard/photos",
    })),
  };
}

// --- shared writes ------------------------------------------------------------

type Orderable = { table: "projects" | "achievements" | "photos"; idCol: "slug" | "id" };

/**
 * Swaps a row with its neighbour in display order (one transaction, rows
 * locked). Only `position` changes: reordering is not a content edit, so
 * `updated_at` is left alone. Returns false when the row is already at the end.
 */
export async function moveRow({ table, idCol }: Orderable, id: string | number, dir: "up" | "down"): Promise<boolean> {
  return transaction(async (tx) => {
    const rows = await tx<{ id: string; position: number }>(
      `select ${idCol}::text id, position from ${table} order by position, ${idCol} for update`,
    );
    const i = rows.findIndex((r) => r.id === String(id));
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= rows.length) return false;
    // Duplicate positions would make a swap a no-op: renumber first.
    if (new Set(rows.map((r) => r.position)).size !== rows.length) {
      for (const [k, r] of rows.entries()) {
        await tx(`update ${table} set position = $1 where ${idCol}::text = $2`, [k, r.id]);
        r.position = k;
      }
    }
    await tx(`update ${table} set position = $1 where ${idCol}::text = $2`, [rows[j].position, rows[i].id]);
    await tx(`update ${table} set position = $1 where ${idCol}::text = $2`, [rows[i].position, rows[j].id]);
    return true;
  });
}

/** Next free position at the end of a table. */
export async function nextPosition(db: Tx, table: Orderable["table"]): Promise<number> {
  const [r] = await db<{ n: number }>(`select coalesce(max(position) + 1, 0)::int n from ${table}`);
  return r.n;
}
