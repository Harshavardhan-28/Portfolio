import "server-only";
import { revalidatePath } from "next/cache";
import { query, transaction } from "@/lib/db";
import { nextPosition } from "@/lib/admin/queries";
import type { Row, Spec } from "@/lib/admin/entities";
import { FieldError, firstError, isUniqueViolation } from "@/lib/admin/validate";
import { SLUG_RE, stateOf, type EditorMeta, type SaveResult, type VisibilityResult } from "@/lib/admin/types";

// Saving, drafts and visibility for projects and achievements. Callers (the
// server actions) must have called requireAdmin() first. The status a row ends
// up with is always decided here from the row's current state and the intent —
// never taken from the client.
//
//   new row        + draft   → insert as hidden, never published ("Draft")
//   new row        + publish → full validation, insert as published
//   hidden/draft   + draft   → write the columns (they are the working copy)
//   hidden/draft   + publish → full validation, write the columns, publish
//   published      + draft   → store the edits in `draft`; live columns untouched
//   published      + publish → full validation, write the columns, clear `draft`
//
// Public pages are revalidated only when something public changed.

const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);

const metaOf = (r: Row): EditorMeta => ({
  state: stateOf(r.status, r.published_at),
  liveSlug: r.slug as string,
  hasDraft: r.draft != null,
  draftUpdatedAt: iso(r.draft_updated_at),
});

const revalidatePublic = () => revalidatePath("/", "layout");

/** The form's starting point: the pending draft if there is one, else the row itself. */
export async function editorData<I>(spec: Spec<I>, slug: string): Promise<{ input: I; meta: EditorMeta } | null> {
  if (!SLUG_RE.test(slug)) return null;
  const [r] = await query<Row>(`select * from ${spec.table} where slug = $1`, [slug]);
  if (!r) return null;
  return { input: spec.toInput((r.draft as Row | null) ?? r), meta: metaOf(r) };
}

export async function saveContent<I>(spec: Spec<I>, originalSlug: unknown, input: unknown, intent: unknown): Promise<SaveResult> {
  if (intent !== "draft" && intent !== "publish") return { ok: false, message: "Unknown save type.", errors: {} };
  if (originalSlug !== null && (typeof originalSlug !== "string" || !SLUG_RE.test(originalSlug))) {
    return { ok: false, message: `Unknown ${spec.noun}.`, errors: {} };
  }
  const publish = intent === "publish";
  const { v, row } = await spec.validate(input, !publish);
  await v.checkImages();
  if (!v.ok) return { ok: false, message: firstError(v.errors), errors: v.errors };

  const T = spec.table;
  const cols = spec.columns;
  const values = cols.map((c) => (spec.jsonCols.has(c) && row[c] != null ? JSON.stringify(row[c]) : row[c]));
  const taken = `Another ${spec.noun} already uses this slug.`;

  let out: { row: Row; changedPublic: boolean };
  try {
    out = await transaction(async (tx) => {
      const slugUsed = async (slug: unknown, except: string | null) =>
        (await tx(`select 1 from ${T} where slug = $1 and slug is distinct from $2`, [slug, except])).length > 0;

      if (originalSlug === null) {
        if (await slugUsed(row.slug, null)) throw new FieldError("slug", taken);
        const n = cols.length;
        const [created] = await tx<Row>(
          `insert into ${T} (${cols.join(", ")}, status, published_at, position)
           values (${cols.map((_, i) => `$${i + 1}`).join(", ")}, $${n + 1}, case when $${n + 1} = 'published' then now() end, $${n + 2})
           returning *`,
          [...values, publish ? "published" : "hidden", await nextPosition(tx, T)],
        );
        return { row: created, changedPublic: publish };
      }

      const [cur] = await tx<Row>(`select * from ${T} where slug = $1 for update`, [originalSlug]);
      if (!cur) throw new FieldError("slug", `This ${spec.noun} no longer exists (deleted elsewhere?).`);
      // Checked now for drafts too (an early warning); checked again when publishing.
      if (row.slug !== originalSlug && (await slugUsed(row.slug, originalSlug))) throw new FieldError("slug", taken);

      if (cur.status === "published" && !publish) {
        // Pending edits only: the live columns (and URL) stay as they are.
        const [updated] = await tx<Row>(
          `update ${T} set draft = $1, draft_updated_at = now() where slug = $2 returning *`,
          [JSON.stringify(row), originalSlug],
        );
        return { row: updated, changedPublic: false };
      }

      const n = cols.length;
      // achievements.project_slug follows a project slug change via ON UPDATE CASCADE.
      const [updated] = await tx<Row>(
        `update ${T} set ${cols.map((c, i) => `${c} = $${i + 1}`).join(", ")},
           updated_at = now(), draft = null, draft_updated_at = null,
           status = case when $${n + 1} then 'published' else status end,
           published_at = case when $${n + 1} then coalesce(published_at, now()) else published_at end
         where slug = $${n + 2}
         returning *`,
        [...values, publish, originalSlug],
      );
      return { row: updated, changedPublic: publish };
    });
  } catch (e) {
    if (e instanceof FieldError) return { ok: false, message: e.message, errors: { [e.field]: e.message } };
    if (isUniqueViolation(e)) return { ok: false, message: "That slug is taken.", errors: { slug: "That slug is taken." } };
    throw e;
  }

  if (out.changedPublic) revalidatePublic();
  return { ok: true, slug: out.row.slug as string, savedAt: new Date().toISOString(), meta: metaOf(out.row), kind: intent };
}

/** Hide (off the site entirely) or publish the row as stored. Publishing runs full validation on the stored columns. */
export async function setVisibility<I>(spec: Spec<I>, slug: unknown, visible: unknown): Promise<VisibilityResult> {
  if (typeof slug !== "string" || !SLUG_RE.test(slug) || typeof visible !== "boolean") {
    return { ok: false, message: "Invalid request." };
  }
  const T = spec.table;
  const [cur] = await query<Row>(`select * from ${T} where slug = $1`, [slug]);
  if (!cur) return { ok: false, message: `That ${spec.noun} no longer exists.` };
  if ((cur.status === "published") === visible) return { ok: true, meta: metaOf(cur) };

  if (visible) {
    const { v } = await spec.validate(spec.toInput(cur), false);
    await v.checkImages();
    if (!v.ok) {
      return {
        ok: false,
        message: `Can't publish “${cur.title}” yet: ${firstError(v.errors)} Open it to fill in what's missing.`,
        errors: v.errors,
      };
    }
  }
  const [updated] = await query<Row>(
    `update ${T} set status = $1, updated_at = now(),
       published_at = case when $1 = 'published' then coalesce(published_at, now()) else published_at end
     where slug = $2 returning *`,
    [visible ? "published" : "hidden", slug],
  );
  if (!updated) return { ok: false, message: `That ${spec.noun} no longer exists.` };
  revalidatePublic();
  return { ok: true, meta: metaOf(updated) };
}

/** Drops pending edits; returns the live values for the form. Nothing public changes. */
export async function discardDraft<I>(spec: Spec<I>, slug: unknown): Promise<{ ok: true; input: I; meta: EditorMeta } | { ok: false; message: string }> {
  if (typeof slug !== "string" || !SLUG_RE.test(slug)) return { ok: false, message: "Invalid request." };
  const [r] = await query<Row>(
    `update ${spec.table} set draft = null, draft_updated_at = null where slug = $1 returning *`,
    [slug],
  );
  if (!r) return { ok: false, message: `That ${spec.noun} no longer exists.` };
  return { ok: true, input: spec.toInput(r), meta: metaOf(r) };
}
