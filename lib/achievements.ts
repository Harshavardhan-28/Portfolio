import "server-only";
import { cache } from "react";
import { query } from "@/lib/db";

/** The structured fact rail shown beside the write-up. Every field is
 * optional — set only what you actually know and the rail renders just that. */
export type AchievementFacts = {
  result?: string;
  built?: string;
  team?: string;
  stack?: string[];
};

// Content lives in the `achievements` table in Neon (one row per entry,
// ordered by `position`); images live in the `images` bucket and are
// referenced by their site path, /media/<key>. Both the homepage section and
// the /achievements pages (grid + each /achievements/[slug] detail page) read
// this same list via getAchievements().
// (data/achievements.json is the pre-migration backup and is no longer read.)
export type Achievement = {
  slug: string;
  title: string;
  tag: string;
  date: string;
  /** City/venue, appended to the "tag · date" line on the hero — e.g. "Bengaluru". */
  location?: string;
  /** Hero image shown at the top of the detail page. Site path (/media/hackathon/<slug>/...). */
  image: string;
  /**
   * CSS `object-position` for the hero crop — the banner is a fixed-height
   * wide strip, so where the subject sits in the source photo determines
   * what survives the crop. A group with heads near the top of a near-square
   * photo needs e.g. "center 15%"; a landscape photo with empty ceiling above
   * the subjects needs a downward bias like "center 30%". Defaults to
   * "center top" — always check the render after adding a new hero.
   */
  heroPosition?: string;
  /** Thumbnail used on the card (home page + /achievements grid). Falls back to `image` when omitted. */
  previewImage?: string;
  /**
   * CSS `object-position` for the preview thumbnail crop. The home page card
   * is aspect-[3/4] and the /achievements grid card is aspect-video (16:9) —
   * a portrait source photo gets cropped hard on the 16:9 grid, so a plain
   * center crop can cut off heads. Defaults to "center".
   */
  previewPosition?: string;
  /** Extra photos shown on the detail page, also under /media/hackathon/<slug>/. Set to null if there's only the cover image. */
  gallery: string[] | null;
  /** Optional per-photo captions for the gallery grid, keyed by the image path (must match an entry in `gallery`). A photo without an entry here just shows its number. */
  galleryCaptions?: Record<string, string>;
  /** One-line teaser shown on the card. */
  summary: string;
  /**
   * The write-up, rendered on the detail page as one block per array entry.
   * Plain strings become paragraphs (the first one gets lead-paragraph
   * styling); prefix a line with "## " for a heading or "> " for a pull quote.
   * Each "## " heading also becomes an entry in the "On this page" nav.
   */
  body: string[];
  /** Structured facts (result, what you built, team, stack) shown in the sidebar rail. Omit entirely to hide the rail. */
  facts?: AchievementFacts;
  /** Link to the project's repo, shown as a button under the fact rail. */
  repoUrl?: string;
  /** Slug of the matching project — shown as a "View Project" button linking to /projects/<slug>. */
  projectSlug?: string;
  /** Set this to link out to an existing blog post instead of the built-in detail page. */
  externalUrl: string | null;
};

type AchievementRow = {
  slug: string;
  title: string;
  tag: string;
  date: string;
  location: string | null;
  image: string;
  hero_position: string | null;
  preview_image: string | null;
  preview_position: string | null;
  gallery: string[] | null;
  gallery_captions: Record<string, string> | null;
  summary: string;
  body: string[];
  facts: AchievementFacts | null;
  repo_url: string | null;
  project_slug: string | null;
  external_url: string | null;
};

// Nullable fields stay null; optional fields become undefined when unset, so
// the result has exactly the shape the JSON had.
const toAchievement = (r: AchievementRow): Achievement => ({
  slug: r.slug,
  title: r.title,
  tag: r.tag,
  date: r.date,
  location: r.location ?? undefined,
  image: r.image,
  heroPosition: r.hero_position ?? undefined,
  previewImage: r.preview_image ?? undefined,
  previewPosition: r.preview_position ?? undefined,
  gallery: r.gallery,
  galleryCaptions: r.gallery_captions ?? undefined,
  summary: r.summary,
  body: r.body,
  facts: r.facts ?? undefined,
  repoUrl: r.repo_url ?? undefined,
  projectSlug: r.project_slug ?? undefined,
  externalUrl: r.external_url,
});

/** All published achievements in display order. Cached per render.
 * Hidden/draft rows are excluded, and a link to a project that isn't
 * published comes back as no link at all (so no page can show its slug,
 * title or a "View project" button). */
export const getAchievements = cache(async (): Promise<Achievement[]> => {
  const rows = await query<AchievementRow>(
    `select a.slug, a.title, a.tag, a.date, a.location, a.image, a.hero_position, a.preview_image,
            a.preview_position, a.gallery, a.gallery_captions, a.summary, a.body, a.facts, a.repo_url,
            case when p.status = 'published' then a.project_slug end as project_slug, a.external_url
       from achievements a
       left join projects p on p.slug = a.project_slug
      where a.status = 'published' and a.image is not null
      order by a.position, a.slug`,
  );
  return rows.map(toAchievement);
});
