import "server-only";
import { cache } from "react";
import { query } from "@/lib/db";

// Content lives in the `projects` table in Neon (one row per project, ordered
// by `position`); images live in the `images` bucket and are referenced by
// their site path, /media/<key>. The /projects grid, each /projects/[slug]
// page and the home page all read this same list via getProjects().
// (data/projects.json is the pre-migration backup and is no longer read.)
export type Project = {
  slug: string;
  title: string;
  tagline: string;
  category: string;
  tags: string[];
  /** Site path of the image (/media/projects/<slug>/...). Leave null until you have a real screenshot — cards fall back to a placeholder. */
  image: string | null;
  /** Small square mark shown next to the category eyebrow on the detail page's hero. Cropped center — source doesn't need to be square. */
  logo: string | null;
  /**
   * How `logo` fills its square chip. "contain" (default) shows the whole
   * source image, letterboxed — safest for a mark with true transparent
   * edges. "cover" crops to fill/zoom — better when the mark sits small in
   * the middle of a lot of empty canvas (e.g. a wide logo lockup on a plain
   * background), at the cost of cropping the source's outer edges.
   */
  logoFit?: "contain" | "cover";
  summary: string;
  description: string[];
  /** UI screenshots shown in the detail page's Gallery section. Site paths (/media/projects/<slug>/...). */
  gallery: string[] | null;
  /** Optional per-photo captions for the gallery, keyed by the image path (must match an entry in `gallery`). */
  galleryCaptions?: Record<string, string>;
  /** System/agent diagrams shown in the detail page's Architecture section — the first entry renders large, the rest as a smaller row below it. */
  architecture: string[] | null;
  /** Optional per-diagram captions for the architecture section, keyed by the image path (must match an entry in `architecture`). */
  architectureCaptions?: Record<string, string>;
  githubUrl: string | null;
  liveUrl: string | null;
  youtubeUrl: string | null;
  whitepaperUrl: string | null;
};

type ProjectRow = {
  slug: string;
  title: string;
  tagline: string;
  category: string;
  tags: string[];
  image: string | null;
  logo: string | null;
  logo_fit: "contain" | "cover" | null;
  summary: string;
  description: string[];
  gallery: string[] | null;
  gallery_captions: Record<string, string> | null;
  architecture: string[] | null;
  architecture_captions: Record<string, string> | null;
  github_url: string | null;
  live_url: string | null;
  youtube_url: string | null;
  whitepaper_url: string | null;
};

// Nullable fields stay null; optional fields become undefined when unset, so
// the result has exactly the shape the JSON had.
const toProject = (r: ProjectRow): Project => ({
  slug: r.slug,
  title: r.title,
  tagline: r.tagline,
  category: r.category,
  tags: r.tags,
  image: r.image,
  logo: r.logo,
  logoFit: r.logo_fit ?? undefined,
  summary: r.summary,
  description: r.description,
  gallery: r.gallery,
  galleryCaptions: r.gallery_captions ?? undefined,
  architecture: r.architecture,
  architectureCaptions: r.architecture_captions ?? undefined,
  githubUrl: r.github_url,
  liveUrl: r.live_url,
  youtubeUrl: r.youtube_url,
  whitepaperUrl: r.whitepaper_url,
});

/** All published projects in display order. Hidden and draft rows (status
 * 'hidden') never leave the database through here, and pending edits live in
 * the `draft` column, which is not read. Cached per render, so a page that
 * asks several times (metadata + page + home sections) queries once. */
export const getProjects = cache(async (): Promise<Project[]> => {
  const rows = await query<ProjectRow>(
    `select slug, title, tagline, category, tags, image, logo, logo_fit, summary, description,
            gallery, gallery_captions, architecture, architecture_captions,
            github_url, live_url, youtube_url, whitepaper_url
       from projects
      where status = 'published'
      order by position, slug`,
  );
  return rows.map(toProject);
});
