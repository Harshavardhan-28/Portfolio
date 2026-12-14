import "server-only";
import { query } from "@/lib/db";
import { keyFromPath } from "@/lib/storage";
import { fromBlockInputs } from "@/lib/admin/blocks";
import { SLUG_RE, type BlockInput, type FieldErrors } from "@/lib/admin/types";

// Hand-rolled validation for dashboard input. Server actions receive untrusted
// JSON, so every reader checks the runtime type before using a value and
// records a field-level message (keyed like the form's fields) on failure.
//
// Relaxed mode (drafts): only "essential" fields (title, slug) are required;
// everything else may be empty. Formats, lengths and integrity still apply
// (a URL that is filled in must be http(s), images must be in the library),
// so a draft never stores something that publishing couldn't read back.

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Collapses CR/LF variants and strips control characters other than newline/tab. */
const clean = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");

const POS_WORD = "(?:left|center|right|top|bottom|-?\\d{1,3}(?:\\.\\d{1,2})?%)";
const POSITION_RE = new RegExp(`^${POS_WORD}(?:\\s+${POS_WORD})?$`);

export class Validator {
  errors: FieldErrors = {};
  /** Image paths referenced by the input, checked against `media` by checkImages(). */
  private images = new Map<string, string>();

  constructor(
    private input: Record<string, unknown>,
    /** Draft mode: skip "required" except for essential fields. */
    readonly relaxed = false,
  ) {}

  static from(input: unknown, { relaxed = false }: { relaxed?: boolean } = {}) {
    return new Validator(isObj(input) ? input : {}, relaxed);
  }

  /** Whether a "required" rule applies in the current mode. */
  private requires(required: boolean | undefined, essential?: boolean) {
    return Boolean(required) && (!this.relaxed || Boolean(essential));
  }

  get ok() {
    return Object.keys(this.errors).length === 0;
  }

  fail(field: string, message: string) {
    this.errors[field] ??= message;
  }

  raw(field: string): unknown {
    // Walks objects and arrays ("gallery.2.caption").
    return field
      .split(".")
      .reduce<unknown>((o, k) => (typeof o === "object" && o !== null ? (o as Record<string, unknown>)[k] : undefined), this.input);
  }

  /** Trimmed single- or multi-line text. */
  text(field: string, opts: { label: string; max: number; required?: boolean; essential?: boolean; multiline?: boolean }): string {
    const v = this.raw(field);
    if (v != null && typeof v !== "string") {
      this.fail(field, `${opts.label} must be text.`);
      return "";
    }
    let s = clean(v ?? "").trim();
    if (!opts.multiline) s = s.replace(/\s*\n\s*/g, " ");
    if (this.requires(opts.required, opts.essential) && !s) this.fail(field, `${opts.label} is required.`);
    if (s.length > opts.max) this.fail(field, `${opts.label} must be at most ${opts.max} characters (now ${s.length}).`);
    return s;
  }

  slug(field: string): string {
    const s = this.text(field, { label: "Slug", max: 60, required: true, essential: true });
    if (s && !SLUG_RE.test(s)) this.fail(field, "Use lowercase letters, numbers and single hyphens (e.g. my-project).");
    return s;
  }

  /** An http(s) URL, or null when empty. */
  url(field: string, label: string): string | null {
    const s = this.text(field, { label, max: 500 });
    if (!s) return null;
    try {
      const u = new URL(s);
      if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
    } catch {
      this.fail(field, `${label} must be a full http:// or https:// URL.`);
    }
    return s;
  }

  /** A CSS object-position like "center 20%" or "40% 15%", or null when empty. */
  position(field: string, label: string): string | null {
    const s = this.text(field, { label, max: 40 }).replace(/\s+/g, " ");
    if (!s) return null;
    if (!POSITION_RE.test(s)) this.fail(field, `${label} must look like "50% 20%" or "center top".`);
    return s;
  }

  oneOf<T extends string>(field: string, label: string, allowed: readonly T[]): T | null {
    const v = this.raw(field);
    if (v === "" || v == null) return null;
    if (typeof v !== "string" || !allowed.includes(v as T)) {
      this.fail(field, `${label} must be one of: ${allowed.join(", ")}.`);
      return null;
    }
    return v as T;
  }

  /** De-duplicated short strings (tags, stack). */
  list(field: string, opts: { label: string; maxItems: number; maxLen: number }): string[] {
    const v = this.raw(field);
    if (v == null) return [];
    if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) {
      this.fail(field, `${opts.label} must be a list of text.`);
      return [];
    }
    const out = [...new Set((v as string[]).map((s) => clean(s).trim().replace(/\s+/g, " ")).filter(Boolean))];
    if (out.length > opts.maxItems) this.fail(field, `At most ${opts.maxItems} ${opts.label.toLowerCase()}.`);
    const long = out.find((s) => s.length > opts.maxLen);
    if (long) this.fail(field, `"${long.slice(0, 20)}…" is longer than ${opts.maxLen} characters.`);
    return out;
  }

  /** One image site path (/media/<key>), or null when empty. */
  image(field: string, label: string, required = false): string | null {
    const v = this.raw(field);
    if (v == null || v === "") {
      if (this.requires(required)) this.fail(field, `${label} is required${this.relaxed ? "" : " to publish"}.`);
      return null;
    }
    if (typeof v !== "string" || !keyFromPath(v) || v.length > 400) {
      this.fail(field, `${label} must be an image from the media library.`);
      return null;
    }
    this.images.set(v, field);
    return v;
  }

  /** Ordered images with captions → stored array (null when empty) + caption map (null when none). */
  captionedImages(field: string, label: string): { paths: string[] | null; captions: Record<string, string> | null } {
    const v = this.raw(field);
    if (v == null) return { paths: null, captions: null };
    if (!Array.isArray(v) || v.length > 40) {
      this.fail(field, `${label} must be a list of at most 40 images.`);
      return { paths: null, captions: null };
    }
    const paths: string[] = [];
    const captions: Record<string, string> = {};
    (v as unknown[]).forEach((item, i) => {
      const f = `${field}.${i}`;
      if (!isObj(item)) return this.fail(f, "Invalid image entry.");
      const src = this.image(`${f}.src`, "Image");
      const caption = this.text(`${f}.caption`, { label: "Caption", max: 300 });
      if (!src) return;
      if (paths.includes(src)) return this.fail(`${f}.src`, "This image is already in the list.");
      paths.push(src);
      if (caption) captions[src] = caption;
    });
    return { paths: paths.length ? paths : null, captions: Object.keys(captions).length ? captions : null };
  }

  /** Write-up blocks → stored string[] with "## " / "> " prefixes. */
  blocks(field: string, label: string): string[] {
    const v = this.raw(field);
    if (v == null) return [];
    if (!Array.isArray(v) || v.length > 120) {
      this.fail(field, `${label} must be a list of at most 120 blocks.`);
      return [];
    }
    const blocks: BlockInput[] = [];
    (v as unknown[]).forEach((item, i) => {
      const f = `${field}.${i}`;
      if (!isObj(item) || !["p", "h", "q"].includes(item.kind as string)) return this.fail(f, "Invalid block.");
      const kind = item.kind as BlockInput["kind"];
      const text = this.text(`${f}.text`, {
        label: kind === "h" ? "Heading" : kind === "q" ? "Quote" : "Paragraph",
        max: kind === "h" ? 120 : 5000,
        required: true,
        multiline: kind !== "h",
      });
      if (kind === "p" && (text.startsWith("## ") || text.startsWith("> "))) {
        this.fail(`${f}.text`, `A paragraph can't start with "${text.slice(0, 3).trim()} " — change the block type instead.`);
      }
      if (i === 0 && kind !== "p" && !this.relaxed) this.fail(`${f}.text`, "The first block is the lead paragraph, so it must be a paragraph.");
      blocks.push({ kind, text });
    });
    return fromBlockInputs(blocks);
  }

  /** Checks every referenced image exists in the media library. */
  async checkImages() {
    if (!this.images.size) return;
    const keys = [...this.images.keys()].map((p) => keyFromPath(p)!);
    const found = new Set((await query<{ key: string }>(`select key from media where key = any($1)`, [keys])).map((r) => r.key));
    for (const [path, field] of this.images) {
      if (!found.has(keyFromPath(path)!)) this.fail(field, `${path} is not in the media library.`);
    }
  }
}

export const firstError = (errors: FieldErrors) => Object.values(errors)[0] ?? "Check the highlighted fields.";

/** Thrown inside a write transaction to roll back and report one field's error. */
export class FieldError extends Error {
  constructor(public field: string, message: string) {
    super(message);
  }
}

/** Postgres unique-violation (e.g. a slug taken between the check and the write). */
export const isUniqueViolation = (e: unknown) => (e as { code?: string } | null)?.code === "23505";

export const isDirection = (d: unknown): d is "up" | "down" => d === "up" || d === "down";
