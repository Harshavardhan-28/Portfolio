import { GetObjectCommand, S3ServiceException } from "@aws-sdk/client-s3";
import { BUCKET, IMMUTABLE, s3 } from "@/lib/storage";

// Serves objects from the private `images` bucket in Neon Object Storage at
// /media/<key> (e.g. /media/projects/prism/dashboard.png). The database stores
// these site paths, and next/image optimises them like any local image.
// Every object in the bucket is publicly readable through this route.

export const runtime = "nodejs";
// The S3 client and bucket name live in lib/storage.ts (shared with the admin dashboard).

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" } });

/** Joins the route segments into a bucket key, or null if any segment could escape the key space. */
function toKey(segments: string[]): string | null {
  if (segments.length === 0) return null;
  for (const s of segments) {
    if (!s || s === "." || s === ".." || s.includes("/") || s.includes("\\") || s.includes("\0")) return null;
  }
  return segments.join("/");
}

export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = toKey((await params).key);
  if (!key) return notFound();

  try {
    const obj = await s3().send(
      new GetObjectCommand({
        Bucket: BUCKET,
        Key: key,
        IfNoneMatch: request.headers.get("if-none-match") ?? undefined,
      }),
    );
    if (!obj.Body) return notFound();
    const headers = new Headers({
      "Content-Type": obj.ContentType ?? "application/octet-stream",
      "Cache-Control": IMMUTABLE,
      "X-Content-Type-Options": "nosniff",
      // Objects are only ever images; if one is opened directly (e.g. an SVG), it cannot run script.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    });
    if (obj.ContentLength != null) headers.set("Content-Length", String(obj.ContentLength));
    if (obj.ETag) headers.set("ETag", obj.ETag);
    if (obj.LastModified) headers.set("Last-Modified", obj.LastModified.toUTCString());
    return new Response(obj.Body.transformToWebStream(), { status: 200, headers });
  } catch (err) {
    const status = err instanceof S3ServiceException ? err.$metadata.httpStatusCode : undefined;
    if (status === 304) return new Response(null, { status: 304, headers: { "Cache-Control": IMMUTABLE } });
    if (status === 404 || (err instanceof S3ServiceException && (err.name === "NoSuchKey" || err.name === "NotFound"))) {
      return notFound();
    }
    console.error(`media: failed to read "${key}":`, err instanceof Error ? err.message : err);
    return new Response("Upstream error", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
