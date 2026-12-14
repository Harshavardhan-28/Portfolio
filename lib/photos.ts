import "server-only";
import { cache } from "react";
import { query } from "@/lib/db";

/** A photo in the home page's social gallery. `src` is a site path
 * (/media/socials/...); an empty `alt` falls back to "Social photo N". */
export type Photo = {
  id: number;
  src: string;
  alt: string;
};

/** Social gallery photos in fan order (left to right). Cached per render. */
export const getPhotos = cache(async (): Promise<Photo[]> =>
  query<Photo>(`select id, src, alt from photos order by position, id`),
);
