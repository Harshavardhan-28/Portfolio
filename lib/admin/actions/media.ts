"use server";

import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3ServiceException } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { BUCKET, IMMUTABLE, keyFromPath, s3 } from "@/lib/storage";
import { listMedia, mediaUsage, toMediaItem } from "@/lib/admin/queries";
import { SECTIONS, UPLOAD_KEY_RE, imageSize, newKey, sniffType, unsafeSvg } from "@/lib/admin/media";
import { MAX_UPLOAD_BYTES, UPLOAD_TYPES, type MediaItem, type MediaUsage, type UploadSection } from "@/lib/admin/types";

// Uploads go straight from the browser to the bucket with a presigned PUT
// (Neon buckets ship with a CORS rule that allows it), then finishUpload()
// verifies the object and records its `media` row. The presigned URL signs the
// key, Content-Type, Content-Length and Cache-Control, so the browser can only
// PUT exactly the file it declared, to a key the server chose. Every action
// checks the session itself.

const PRESIGN_SECONDS = 300;

const isNotFound = (e: unknown) =>
  e instanceof S3ServiceException && (e.$metadata.httpStatusCode === 404 || e.name === "NotFound" || e.name === "NoSuchKey");

export type UploadTicket = { ok: true; key: string; url: string; headers: Record<string, string> } | { ok: false; message: string };

/** Step 1: validate the declared file and return a short-lived presigned PUT for a fresh key. */
export async function createUpload(input: {
  section: UploadSection;
  slug: string;
  name: string;
  contentType: string;
  bytes: number;
}): Promise<UploadTicket> {
  await requireAdmin();
  const { section, slug, name, contentType, bytes } = input ?? {};
  if (!SECTIONS.includes(section)) return { ok: false, message: "Unknown upload folder." };
  if (typeof contentType !== "string" || !UPLOAD_TYPES[contentType]) {
    return { ok: false, message: "Only WebP, PNG, JPEG, GIF, SVG and AVIF images can be uploaded." };
  }
  if (!Number.isInteger(bytes) || bytes < 1) return { ok: false, message: "The file is empty." };
  if (bytes > MAX_UPLOAD_BYTES) {
    return { ok: false, message: `The file is ${(bytes / 1048576).toFixed(1)} MB; the limit is ${MAX_UPLOAD_BYTES / 1048576} MB.` };
  }
  const key = newKey(section, typeof slug === "string" ? slug : "", typeof name === "string" ? name : "image", contentType);
  // A random key will not collide in practice; check anyway, since objects are cached immutable.
  if ((await query(`select 1 from media where key = $1`, [key])).length) return { ok: false, message: "Key collision, try again." };
  try {
    await s3().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return { ok: false, message: "Key collision, try again." };
  } catch (e) {
    if (!isNotFound(e)) throw e;
  }
  const url = await getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType, ContentLength: bytes, CacheControl: IMMUTABLE }),
    { expiresIn: PRESIGN_SECONDS, signableHeaders: new Set(["content-type", "content-length", "cache-control"]) },
  );
  return { ok: true, key, url, headers: { "Content-Type": contentType, "Cache-Control": IMMUTABLE } };
}

export type FinishResult = { ok: true; item: MediaItem } | { ok: false; message: string };

/** Step 2: confirm the uploaded object is the image it claims to be, then record it in `media`. */
export async function finishUpload(input: { key: string; width?: number | null; height?: number | null }): Promise<FinishResult> {
  await requireAdmin();
  const key = input?.key;
  if (typeof key !== "string" || !UPLOAD_KEY_RE.test(key)) return { ok: false, message: "Invalid upload key." };
  if ((await query(`select 1 from media where key = $1`, [key])).length) return { ok: false, message: "This upload was already recorded." };

  const discard = async (message: string): Promise<FinishResult> => {
    await s3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key })).catch(() => {});
    return { ok: false, message };
  };

  let head;
  try {
    head = await s3().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
  } catch (e) {
    if (isNotFound(e)) return { ok: false, message: "The upload didn't reach storage. Try again." };
    throw e;
  }
  const contentType = head.ContentType ?? "";
  const bytes = head.ContentLength ?? 0;
  const ext = key.slice(key.lastIndexOf(".") + 1);
  if (UPLOAD_TYPES[contentType] !== ext) return discard("The stored file type doesn't match the upload.");
  if (bytes < 1 || bytes > MAX_UPLOAD_BYTES) return discard("The stored file is empty or too large.");

  // Read the header bytes (all of an SVG) to check the real format and size.
  const range = contentType === "image/svg+xml" ? undefined : "bytes=0-131071";
  const obj = await s3().send(new GetObjectCommand({ Bucket: BUCKET, Key: key, Range: range }));
  const buf = Buffer.from((await obj.Body?.transformToByteArray()) ?? []);
  if (sniffType(buf) !== contentType) return discard("That file isn't a valid image of the declared type.");
  if (contentType === "image/svg+xml" && unsafeSvg(buf)) return discard("SVGs with scripts, event handlers or embedded HTML aren't allowed.");

  let { width, height } = imageSize(buf, contentType);
  const okDim = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 30000;
  if (!width || !height) {
    // Fall back to what the browser measured (e.g. an SVG without width/height/viewBox).
    width = okDim(input.width) ? input.width : null;
    height = okDim(input.height) ? input.height : null;
  }

  const [row] = await query<{
    key: string; content_type: string; bytes: number; width: number | null; height: number | null; created_at: Date;
  }>(
    `insert into media (key, content_type, bytes, width, height) values ($1, $2, $3, $4, $5)
     returning key, content_type, bytes, width, height, created_at`,
    [key, contentType, bytes, width, height],
  );
  return { ok: true, item: toMediaItem(row) };
}

/** The media library, for the image picker. */
export async function getMediaLibrary(): Promise<MediaItem[]> {
  await requireAdmin();
  return listMedia();
}

export type DeleteMediaResult = { ok: true } | { ok: false; message: string; usages?: MediaUsage[] };

/** Deletes an unreferenced image: its `media` row and the bucket object, together. */
export async function deleteMedia(path: unknown): Promise<DeleteMediaResult> {
  await requireAdmin();
  const key = typeof path === "string" ? keyFromPath(path) : null;
  if (!key) return { ok: false, message: "Unknown image." };
  const result = await transaction(async (tx): Promise<DeleteMediaResult> => {
    // Lock the media row, then re-check references inside the transaction.
    const found = await tx(`select key from media where key = $1 for update`, [key]);
    if (!found.length) return { ok: false, message: "That image is not in the library (already deleted?)." };
    const usages = (await mediaUsage(tx)).get(path as string) ?? [];
    if (usages.length) {
      return { ok: false, message: "This image is still in use. Remove it from these first:", usages };
    }
    await tx(`delete from media where key = $1`, [key]);
    // If the bucket delete fails, the throw rolls the row delete back.
    await s3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
    return { ok: true };
  });
  if (result.ok) revalidatePath("/dashboard", "layout");
  return result;
}
