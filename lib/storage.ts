import "server-only";
import { S3Client } from "@aws-sdk/client-s3";

// The private `images` bucket in Neon Object Storage. Shared by the public
// /media route (reads) and the admin dashboard (presigned uploads, deletes).
// Credentials come from AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY.

export const BUCKET = "images";
/** Objects are never overwritten (a new image always gets a new key), so they can be cached for a year. */
export const IMMUTABLE = "public, max-age=31536000, immutable";

const globalForS3 = globalThis as unknown as { __s3?: S3Client };

export function s3() {
  globalForS3.__s3 ??= new S3Client({
    forcePathStyle: true, // required: Neon uses path-style addressing
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    region: process.env.AWS_REGION,
    // Only add checksums where S3 requires them, so presigned PUT URLs don't
    // carry a checksum of an empty body that the browser's upload won't match.
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return globalForS3.__s3;
}

/** "/media/projects/x.png" -> "projects/x.png" (null if not a /media path). */
export const keyFromPath = (p: string) => (p.startsWith("/media/") ? p.slice("/media/".length) : null);
/** "projects/x.png" -> "/media/projects/x.png" */
export const pathFromKey = (k: string) => `/media/${k}`;
