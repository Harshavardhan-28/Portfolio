"use client";

import { createUpload, finishUpload } from "@/lib/admin/actions/media";
import { MAX_UPLOAD_BYTES, UPLOAD_TYPES, type MediaItem, type UploadSection } from "@/lib/admin/types";

// Browser side of an upload: downscale + re-encode, then presigned PUT straight
// to the bucket, then ask the server to verify and record it.

const MAX_EDGE = 2400;
const WEBP_QUALITY = 0.82;
/** Formats kept byte-for-byte (re-encoding would break animation / vectors). */
const PASSTHROUGH = new Set(["image/svg+xml", "image/gif"]);

export type Stage = "preparing" | "uploading" | "verifying";

type Prepared = { blob: Blob; type: string; name: string; width: number | null; height: number | null };

function measure(url: string): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || null, height: img.naturalHeight || null });
    img.onerror = () => resolve({ width: null, height: null });
    img.src = url;
  });
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const unreadable = (file: File) => {
  const heic = /\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type);
  return new Error(
    heic
      ? `“${file.name}” is a HEIC photo, which this browser can't read. Export it as JPEG or PNG (on iPhone: Settings → Camera → Formats → Most Compatible) and try again.`
      : `This browser can't read “${file.name}” as an image. Try a JPEG, PNG or WebP.`,
  );
};

/** Downscales to MAX_EDGE on the long side and re-encodes to WebP (SVG/GIF pass through). */
export async function prepareImage(file: File): Promise<Prepared> {
  if (PASSTHROUGH.has(file.type)) {
    const url = URL.createObjectURL(file);
    try {
      const { width, height } = await measure(url);
      if (file.type === "image/gif" && !width) throw unreadable(file);
      return { blob: file, type: file.type, name: file.name, width, height };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw unreadable(file);
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't process the image in this browser.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let blob = await toBlob(canvas, "image/webp", WEBP_QUALITY);
  // Browsers without a WebP encoder return PNG instead; use JPEG for photos then.
  if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, file.type === "image/png" ? "image/png" : "image/jpeg", 0.86);
  if (!blob) throw new Error("Couldn't encode the image in this browser.");

  // An already-small web image can come out larger after re-encoding: keep the original then.
  if (scale === 1 && UPLOAD_TYPES[file.type] && file.size <= blob.size) {
    return { blob: file, type: file.type, name: file.name, width, height };
  }
  return { blob, type: blob.type, name: file.name, width, height };
}

/** Full upload; resolves with the recorded media item or throws an Error with a user-facing message. */
export async function uploadImage(
  file: File,
  section: UploadSection,
  slug: string,
  onStage?: (s: Stage) => void,
): Promise<MediaItem> {
  onStage?.("preparing");
  const p = await prepareImage(file);
  if (!UPLOAD_TYPES[p.type]) throw new Error(`${p.type || "This file type"} can't be uploaded. Use WebP, PNG, JPEG, GIF, SVG or AVIF.`);
  if (p.blob.size > MAX_UPLOAD_BYTES) {
    throw new Error(`“${file.name}” is ${(p.blob.size / 1048576).toFixed(1)} MB after processing; the limit is ${MAX_UPLOAD_BYTES / 1048576} MB.`);
  }

  onStage?.("uploading");
  const ticket = await createUpload({ section, slug, name: p.name, contentType: p.type, bytes: p.blob.size });
  if (!ticket.ok) throw new Error(ticket.message);
  let put: Response;
  try {
    put = await fetch(ticket.url, { method: "PUT", headers: ticket.headers, body: p.blob });
  } catch {
    throw new Error("The upload couldn't reach storage (network or CORS). Check your connection and try again.");
  }
  if (!put.ok) throw new Error(`Storage refused the upload (HTTP ${put.status}). Try again.`);

  onStage?.("verifying");
  const done = await finishUpload({ key: ticket.key, width: p.width, height: p.height });
  if (!done.ok) throw new Error(done.message);
  return done.item;
}
