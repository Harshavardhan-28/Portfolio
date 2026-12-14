"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { moveRow } from "@/lib/admin/queries";
import { discardDraft, saveContent, setVisibility } from "@/lib/admin/content";
import { achievementSpec } from "@/lib/admin/entities";
import { isDirection } from "@/lib/admin/validate";
import { SLUG_RE, type ActionResult, type SaveIntent, type SaveResult, type VisibilityResult } from "@/lib/admin/types";

// Hackathons (table `achievements`). Every action checks the session itself.

/**
 * Creates (originalSlug = null) or updates a hackathon. intent "draft" saves without
 * changing what's public (relaxed validation); "publish" validates fully and
 * makes it live. See lib/admin/content.ts for the state table.
 */
export async function saveAchievement(originalSlug: string | null, input: unknown, intent: SaveIntent): Promise<SaveResult> {
  await requireAdmin();
  return saveContent(achievementSpec, originalSlug, input, intent);
}

/** Hide from the site (visible = false) or publish the hackathon as stored (full validation). */
export async function setAchievementVisibility(slug: unknown, visible: unknown): Promise<VisibilityResult> {
  await requireAdmin();
  return setVisibility(achievementSpec, slug, visible);
}

/** Drops the pending draft of a published hackathon; returns the live values. */
export async function discardAchievementDraft(slug: unknown) {
  await requireAdmin();
  return discardDraft(achievementSpec, slug);
}

export async function deleteAchievement(slug: unknown): Promise<ActionResult> {
  await requireAdmin();
  if (typeof slug !== "string" || !SLUG_RE.test(slug)) return { ok: false, message: "Unknown hackathon." };
  const deleted = await transaction(async (tx) => (await tx(`delete from achievements where slug = $1 returning slug`, [slug])).length);
  if (!deleted) return { ok: false, message: "That hackathon was already deleted." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function moveAchievement(slug: unknown, dir: unknown): Promise<ActionResult> {
  await requireAdmin();
  if (typeof slug !== "string" || !SLUG_RE.test(slug) || !isDirection(dir)) return { ok: false, message: "Invalid move." };
  if (!(await moveRow({ table: "achievements", idCol: "slug" }, slug, dir))) return { ok: false, message: "Already at the end." };
  revalidatePath("/", "layout");
  return { ok: true };
}
