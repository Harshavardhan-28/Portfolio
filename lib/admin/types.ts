// Shapes exchanged between the dashboard's client forms and its server
// actions. Pure types/constants: safe to import from client and server code.

/** A write-up block: paragraph, "## " heading or "> " pull quote (see lib/collection.ts). */
export type BlockKind = "p" | "h" | "q";
/** `id` is a client-side React key only; it is never stored. */
export type BlockInput = { kind: BlockKind; text: string; id?: string };

/** An image in an ordered list (gallery, architecture) with its optional caption. */
export type CaptionedImage = { src: string; caption: string };

export type ProjectInput = {
  slug: string;
  title: string;
  tagline: string;
  category: string;
  tags: string[];
  image: string | null;
  logo: string | null;
  /** "" = default ("contain"). */
  logoFit: "" | "contain" | "cover";
  summary: string;
  description: BlockInput[];
  gallery: CaptionedImage[];
  architecture: CaptionedImage[];
  githubUrl: string;
  liveUrl: string;
  youtubeUrl: string;
  whitepaperUrl: string;
};

export type AchievementInput = {
  slug: string;
  title: string;
  tag: string;
  date: string;
  location: string;
  image: string | null;
  heroPosition: string;
  previewImage: string | null;
  previewPosition: string;
  gallery: CaptionedImage[];
  summary: string;
  body: BlockInput[];
  facts: { result: string; built: string; team: string; stack: string[] };
  repoUrl: string;
  projectSlug: string;
  externalUrl: string;
};

export type FieldErrors = Record<string, string>;

/**
 * What the dashboard calls a row: "published" (status 'published'), "hidden"
 * (status 'hidden', was public before) or "draft" (status 'hidden', never
 * published). Derived on the server from status + published_at.
 */
export type ContentState = "published" | "hidden" | "draft";

export const stateOf = (status: unknown, publishedAt: unknown): ContentState =>
  status === "published" ? "published" : publishedAt ? "hidden" : "draft";

/** Server-side facts about the row behind an edit form. */
export type EditorMeta = {
  state: ContentState;
  /** The row's current slug (the live URL for a published row). */
  liveSlug: string;
  /** Pending edits saved in the `draft` column (published rows). */
  hasDraft: boolean;
  draftUpdatedAt: string | null;
};

/** "draft": save without changing what's public. "publish": full validation, then live. */
export type SaveIntent = "draft" | "publish";

export type SaveResult =
  | { ok: true; slug: string; savedAt: string; meta: EditorMeta; kind: SaveIntent }
  | { ok: false; message: string; errors: FieldErrors };

export type VisibilityResult =
  | { ok: true; meta: EditorMeta }
  | { ok: false; message: string; errors?: FieldErrors };

export type ActionResult = { ok: true } | { ok: false; message: string };

export type MediaItem = {
  key: string;
  /** Site path stored in content: /media/<key>. */
  path: string;
  contentType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  createdAt: string;
};

/** A row that references a media item. */
export type MediaUsage = { kind: "project" | "hackathon" | "photo"; id: string; title: string; field: string; href: string };

/** Row shown in the projects / hackathons lists. */
export type ListRow = {
  id: string;
  title: string;
  image: string | null;
  fact: string;
  updatedAt: string;
  publicHref: string;
  editHref: string;
  state: ContentState;
  hasDraft: boolean;
};

export type PhotoRow = { id: number; src: string; alt: string; updatedAt: string };

/** Folders uploads go into: <section>/<slug-or-misc>/<random>-<name>.<ext>. */
export type UploadSection = "projects" | "hackathon" | "socials" | "misc";

/** Content types the bucket accepts, with the extension each is stored under. */
export const UPLOAD_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/avif": "avif",
};

/** Largest upload accepted. Photos are downscaled to 2400px WebP in the browser first, so real uploads are far smaller. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "My Cool Project!" -> "my-cool-project" */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
