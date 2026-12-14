"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { moveRow } from "@/lib/admin/queries";
import { discardDraft, saveContent, setVisibility } from "@/lib/admin/content";
import { projectSpec } from "@/lib/admin/entities";
import { isDirection } from "@/lib/admin/validate";
import { SLUG_RE, type ActionResult, type SaveIntent, type SaveResult, type VisibilityResult } from "@/lib/admin/types";

// Every action checks the session itself (requireAdmin redirects to /admin
// and nothing below it runs) — the proxy is not relied on.

/** Creates (originalSlug = null) or updates a project. Renaming the slug cascades to achievements.project_slug. */
/**
 * Creates (originalSlug = null) or updates a project. intent "draft" saves without
 * changing what's public (relaxed validation); "publish" validates fully and
 * makes it live. See lib/admin/content.ts for the state table.
 */
export async function saveProject(originalSlug: string | null, input: unknown, intent: SaveIntent): Promise<SaveResult> {
  await requireAdmin();
  return saveContent(projectSpec, originalSlug, input, intent);
}

/** Hide from the site (visible = false) or publish the project as stored (full validation). */
export async function setProjectVisibility(slug: unknown, visible: unknown): Promise<VisibilityResult> {
  await requireAdmin();
  return setVisibility(projectSpec, slug, visible);
}

/** Drops the pending draft of a published project; returns the live values. */
export async function discardProjectDraft(slug: unknown) {
  await requireAdmin();
  return discardDraft(projectSpec, slug);
}

export async function deleteProject(slug: unknown): Promise<ActionResult> {
  await requireAdmin();
  if (typeof slug !== "string" || !SLUG_RE.test(slug)) return { ok: false, message: "Unknown project." };
  // Linked hackathons keep existing; their project link is cleared (ON DELETE SET NULL).
  const deleted = await transaction(async (tx) => (await tx(`delete from projects where slug = $1 returning slug`, [slug])).length);
  if (!deleted) return { ok: false, message: "That project was already deleted." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function moveProject(slug: unknown, dir: unknown): Promise<ActionResult> {
  await requireAdmin();
  if (typeof slug !== "string" || !SLUG_RE.test(slug) || !isDirection(dir)) return { ok: false, message: "Invalid move." };
  if (!(await moveRow({ table: "projects", idCol: "slug" }, slug, dir))) return { ok: false, message: "Already at the end." };
  revalidatePath("/", "layout");
  return { ok: true };
}
