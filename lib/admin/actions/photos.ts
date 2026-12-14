"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { moveRow, nextPosition } from "@/lib/admin/queries";
import { Validator, firstError, isDirection, isUniqueViolation } from "@/lib/admin/validate";
import type { ActionResult } from "@/lib/admin/types";

// The home page's social gallery (table `photos`). Every action checks the session itself.

const validId = (id: unknown): id is number => Number.isInteger(id) && (id as number) > 0;

export async function addPhoto(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const v = Validator.from(input);
  const src = v.image("src", "Photo", true);
  const alt = v.text("alt", { label: "Alt text", max: 300 });
  await v.checkImages();
  if (!v.ok || !src) return { ok: false, message: firstError(v.errors) };
  try {
    await transaction(async (tx) => {
      await tx(`insert into photos (src, alt, position) values ($1, $2, $3)`, [src, alt, await nextPosition(tx, "photos")]);
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, message: "That image is already in the social gallery." };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updatePhotoAlt(id: unknown, input: unknown): Promise<ActionResult> {
  await requireAdmin();
  if (!validId(id)) return { ok: false, message: "Unknown photo." };
  const v = Validator.from(input);
  const alt = v.text("alt", { label: "Alt text", max: 300 });
  if (!v.ok) return { ok: false, message: firstError(v.errors) };
  const rows = await query(`update photos set alt = $1, updated_at = now() where id = $2 returning id`, [alt, id]);
  if (!rows.length) return { ok: false, message: "That photo no longer exists." };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Removes the photo from the gallery. The image itself stays in the media library. */
export async function deletePhoto(id: unknown): Promise<ActionResult> {
  await requireAdmin();
  if (!validId(id)) return { ok: false, message: "Unknown photo." };
  const deleted = await transaction(async (tx) => (await tx(`delete from photos where id = $1 returning id`, [id])).length);
  if (!deleted) return { ok: false, message: "That photo was already removed." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function movePhoto(id: unknown, dir: unknown): Promise<ActionResult> {
  await requireAdmin();
  if (!validId(id) || !isDirection(dir)) return { ok: false, message: "Invalid move." };
  if (!(await moveRow({ table: "photos", idCol: "id" }, id, dir))) return { ok: false, message: "Already at the end." };
  revalidatePath("/", "layout");
  return { ok: true };
}
