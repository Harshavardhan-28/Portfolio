import "server-only";
import { query } from "@/lib/db";
import { toBlockInputs } from "@/lib/admin/blocks";
import { Validator } from "@/lib/admin/validate";
import type { AchievementFacts } from "@/lib/achievements";
import type { AchievementInput, CaptionedImage, ProjectInput } from "@/lib/admin/types";

// One description per editable table: its content columns, how form input is
// validated into a row (column name → value), and how a row — live columns or
// a stored `draft` object, which has the same keys — maps back to form input.

export type Row = Record<string, unknown>;

export type Spec<I> = {
  table: "projects" | "achievements";
  noun: string;
  /** Content columns written by a save, slug first. */
  columns: readonly string[];
  /** Columns bound as JSON text (jsonb). */
  jsonCols: ReadonlySet<string>;
  /** Form input → row. `relaxed` = draft rules (only title and slug required). */
  validate(input: unknown, relaxed: boolean): Promise<{ v: Validator; row: Row }>;
  toInput(r: Row): I;
};

const captioned = (paths: unknown, captions: unknown): CaptionedImage[] =>
  ((paths as string[] | null) ?? []).map((src) => ({ src, caption: (captions as Record<string, string> | null)?.[src] ?? "" }));
const str = (v: unknown) => (typeof v === "string" ? v : "");
const strOrNull = (v: unknown) => (typeof v === "string" && v ? v : null);

export const projectSpec: Spec<ProjectInput> = {
  table: "projects",
  noun: "project",
  columns: [
    "slug", "title", "tagline", "category", "tags", "image", "logo", "logo_fit", "summary", "description",
    "gallery", "gallery_captions", "architecture", "architecture_captions", "github_url", "live_url",
    "youtube_url", "whitepaper_url",
  ],
  jsonCols: new Set(["gallery_captions", "architecture_captions"]),
  async validate(input, relaxed) {
    const v = Validator.from(input, { relaxed });
    const gallery = v.captionedImages("gallery", "Gallery");
    const architecture = v.captionedImages("architecture", "Architecture");
    const row: Row = {
      slug: v.slug("slug"),
      title: v.text("title", { label: "Title", max: 120, required: true, essential: true }),
      tagline: v.text("tagline", { label: "Tagline", max: 200 }),
      category: v.text("category", { label: "Category", max: 60 }),
      tags: v.list("tags", { label: "Tags", maxItems: 20, maxLen: 40 }),
      image: v.image("image", "Cover image"),
      logo: v.image("logo", "Logo"),
      logo_fit: v.oneOf("logoFit", "Logo fit", ["contain", "cover"] as const),
      summary: v.text("summary", { label: "Summary", max: 600, multiline: true }),
      description: v.blocks("description", "Write-up"),
      gallery: gallery.paths,
      gallery_captions: gallery.captions,
      architecture: architecture.paths,
      architecture_captions: architecture.captions,
      github_url: v.url("githubUrl", "GitHub URL"),
      live_url: v.url("liveUrl", "Live URL"),
      youtube_url: v.url("youtubeUrl", "YouTube URL"),
      whitepaper_url: v.url("whitepaperUrl", "Whitepaper URL"),
    };
    return { v, row };
  },
  toInput: (r) => ({
    slug: str(r.slug),
    title: str(r.title),
    tagline: str(r.tagline),
    category: str(r.category),
    tags: (r.tags as string[] | null) ?? [],
    image: strOrNull(r.image),
    logo: strOrNull(r.logo),
    logoFit: r.logo_fit === "contain" || r.logo_fit === "cover" ? r.logo_fit : "",
    summary: str(r.summary),
    description: toBlockInputs((r.description as string[] | null) ?? []),
    gallery: captioned(r.gallery, r.gallery_captions),
    architecture: captioned(r.architecture, r.architecture_captions),
    githubUrl: str(r.github_url),
    liveUrl: str(r.live_url),
    youtubeUrl: str(r.youtube_url),
    whitepaperUrl: str(r.whitepaper_url),
  }),
};

export const achievementSpec: Spec<AchievementInput> = {
  table: "achievements",
  noun: "hackathon",
  columns: [
    "slug", "title", "tag", "date", "location", "image", "hero_position", "preview_image", "preview_position",
    "gallery", "gallery_captions", "summary", "body", "facts", "repo_url", "project_slug", "external_url",
  ],
  jsonCols: new Set(["gallery_captions", "facts"]),
  async validate(input, relaxed) {
    const v = Validator.from(input, { relaxed });
    const facts = {
      result: v.text("facts.result", { label: "Result", max: 120 }),
      built: v.text("facts.built", { label: "Built", max: 160 }),
      team: v.text("facts.team", { label: "Team", max: 160 }),
      stack: v.list("facts.stack", { label: "Stack", maxItems: 20, maxLen: 40 }),
    };
    const factsJson = Object.fromEntries(
      Object.entries(facts).filter(([, val]) => (Array.isArray(val) ? val.length > 0 : Boolean(val))),
    );
    const gallery = v.captionedImages("gallery", "Gallery");
    const row: Row = {
      slug: v.slug("slug"),
      title: v.text("title", { label: "Title", max: 120, required: true, essential: true }),
      tag: v.text("tag", { label: "Tag", max: 40 }),
      date: v.text("date", { label: "Date", max: 40 }),
      location: v.text("location", { label: "Location", max: 80 }) || null,
      // Required to publish (the hero banner); a draft may not have one yet.
      image: v.image("image", "Hero image", true),
      hero_position: v.position("heroPosition", "Hero position"),
      preview_image: v.image("previewImage", "Preview image"),
      preview_position: v.position("previewPosition", "Preview position"),
      gallery: gallery.paths,
      gallery_captions: gallery.captions,
      summary: v.text("summary", { label: "Summary", max: 400, multiline: true }),
      body: v.blocks("body", "Write-up"),
      facts: Object.keys(factsJson).length ? (factsJson as AchievementFacts) : null,
      repo_url: v.url("repoUrl", "Repo URL"),
      project_slug: v.text("projectSlug", { label: "Linked project", max: 60 }) || null,
      external_url: v.url("externalUrl", "External URL"),
    };
    if (row.project_slug) {
      const [p] = await query(`select 1 from projects where slug = $1`, [row.project_slug]);
      if (!p) v.fail("projectSlug", "That project doesn't exist.");
    }
    return { v, row };
  },
  toInput: (r) => {
    const facts = (r.facts as AchievementFacts | null) ?? {};
    return {
      slug: str(r.slug),
      title: str(r.title),
      tag: str(r.tag),
      date: str(r.date),
      location: str(r.location),
      image: strOrNull(r.image),
      heroPosition: str(r.hero_position),
      previewImage: strOrNull(r.preview_image),
      previewPosition: str(r.preview_position),
      gallery: captioned(r.gallery, r.gallery_captions),
      summary: str(r.summary),
      body: toBlockInputs((r.body as string[] | null) ?? []),
      facts: { result: facts.result ?? "", built: facts.built ?? "", team: facts.team ?? "", stack: facts.stack ?? [] },
      repoUrl: str(r.repo_url),
      projectSlug: str(r.project_slug),
      externalUrl: str(r.external_url),
    };
  },
};
