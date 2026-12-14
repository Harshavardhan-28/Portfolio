import "server-only";
import { randomBytes } from "node:crypto";
import { SLUG_RE, UPLOAD_TYPES, type UploadSection } from "@/lib/admin/types";

// Upload helpers: server-generated keys, magic-byte sniffing and image
// dimensions read from file headers (no image library).

export const SECTIONS: readonly UploadSection[] = ["projects", "hackathon", "socials", "misc"];

const RANDOM_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** 8 random [a-z0-9] characters. */
function randomId(): string {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => RANDOM_ALPHABET[b % RANDOM_ALPHABET.length]).join("");
}

/** "My Photo (1).HEIC.png" -> "my-photo-1-heic" */
export function sanitiseName(name: string): string {
  const base = name.replace(/\.[^.]*$/, "");
  const s = base
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return s || "image";
}

/** A fresh key: <section>/<slug-or-misc>/<8-char-random>-<sanitised-name>.<ext>. Never reused. */
export function newKey(section: UploadSection, slug: string, name: string, contentType: string): string {
  const folder = SLUG_RE.test(slug) && slug.length <= 60 ? slug : "misc";
  return `${section}/${folder}/${randomId()}-${sanitiseName(name)}.${UPLOAD_TYPES[contentType]}`;
}

/** Matches keys produced by newKey (the only keys finishUpload will record). */
export const UPLOAD_KEY_RE = /^(projects|hackathon|socials|misc)\/[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]{8}-[a-z0-9]+(-[a-z0-9]+)*\.(webp|png|jpg|gif|svg|avif)$/;

/** The content type the file's first bytes actually indicate (null if not an allowed image). */
export function sniffType(buf: Buffer): string | null {
  if (buf.length >= 8 && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a) return "image/png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.toString("ascii", 0, 6))) return "image/gif";
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp" && /^(avif|avis)$/.test(buf.toString("ascii", 8, 12))) return "image/avif";
  const head = buf.toString("utf8", 0, Math.min(buf.length, 4096)).replace(/^﻿/, "").trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return "image/svg+xml";
  return null;
}

/** Pixel size from the file header, or nulls when it can't be read from `buf`. */
export function imageSize(buf: Buffer, type: string): { width: number | null; height: number | null } {
  try {
    if (type === "image/png" && buf.readUInt32BE(12) === 0x49484452) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if (type === "image/gif") return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    if (type === "image/jpeg") {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        if (marker === 0xff) { i++; continue; }
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        }
        i += 2 + len;
      }
    }
    if (type === "image/webp") {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8X") return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    }
    if (type === "image/avif") {
      // First 'ispe' (image spatial extents) box: size(4) 'ispe' version/flags(4) width(4) height(4).
      const i = buf.indexOf("ispe", 0, "ascii");
      if (i > 0 && i + 16 <= buf.length) return { width: buf.readUInt32BE(i + 8), height: buf.readUInt32BE(i + 12) };
    }
    if (type === "image/svg+xml") {
      const tag = buf.toString("utf8").match(/<svg\b[^>]*>/i)?.[0] ?? "";
      const num = (attr: string) => {
        const m = tag.match(new RegExp(`\\s${attr}\\s*=\\s*["']\\s*([\\d.]+)(px)?\\s*["']`, "i"));
        return m ? Math.round(Number(m[1])) : null;
      };
      const w = num("width");
      const h = num("height");
      if (w && h) return { width: w, height: h };
      const vb = tag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
      if (vb) return { width: Math.round(Number(vb[1])), height: Math.round(Number(vb[2])) };
    }
  } catch {
    // fall through
  }
  return { width: null, height: null };
}

/** Reject SVGs that carry script or embedded HTML (they'd be inert in <img>, but keep the library clean). */
export const unsafeSvg = (buf: Buffer) => /<script\b|<foreignObject\b|\son[a-z]+\s*=|javascript:/i.test(buf.toString("utf8"));
