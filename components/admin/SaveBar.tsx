"use client";

import { RelativeTime } from "@/components/admin/ui";
import type { LastEvent } from "@/components/admin/useEditForm";
import type { EditorMeta, FieldErrors, SaveIntent } from "@/lib/admin/types";

/**
 * Sticky footer: save state plus the actions for the row's state.
 *   new:        [Save draft] [Publish]
 *   published:  [Hide from site]  [Save draft] [Publish changes]
 *   hidden:     [Save draft] [Publish]
 * Publish is the one primary (green) action.
 */
export default function SaveBar({
  isNew,
  meta,
  dirty,
  pending,
  pendingIntent,
  errors,
  message,
  last,
  onDiscardLocal,
  onSave,
  onHide,
  hiding,
}: {
  isNew: boolean;
  meta: EditorMeta | null;
  dirty: boolean;
  pending: boolean;
  pendingIntent: SaveIntent | null;
  errors: FieldErrors;
  message: string | null;
  last: LastEvent | null;
  onDiscardLocal: () => void;
  onSave: (intent: SaveIntent) => void;
  onHide?: () => void;
  hiding?: boolean;
}) {
  const state = meta?.state ?? "draft";
  const live = !isNew && state === "published";
  const busy = pending || Boolean(hiding);
  const errorCount = Object.keys(errors).length;

  let status: React.ReactNode;
  if (pendingIntent) status = <span style={{ color: "var(--muted)" }}>{pendingIntent === "draft" ? "Saving draft…" : "Publishing…"}</span>;
  else if (hiding) status = <span style={{ color: "var(--muted)" }}>Hiding…</span>;
  else if (message)
    status = (
      <span className="adm-error flex items-center gap-1.5">
        <i className="ph ph-warning-circle" aria-hidden />
        {errorCount > 1 ? `${errorCount} fields need attention. ${message}` : message}
      </span>
    );
  else if (dirty) status = <span style={{ color: "var(--fg)" }}>Unsaved changes</span>;
  else if (last) {
    const t = <RelativeTime iso={last.at} />;
    status =
      last.kind === "publish" ? (
        <span className="flex items-center gap-1.5" style={{ color: "var(--accentText)" }}>
          <i className="ph-fill ph-check-circle" aria-hidden /> Published {t} · live on the site
        </span>
      ) : last.kind === "hidden" ? (
        <span style={{ color: "var(--fg)" }}>Hidden {t} · removed from the site</span>
      ) : last.kind === "discarded" ? (
        <span style={{ color: "var(--fg)" }}>Draft discarded · showing the {live ? "live" : "saved"} version</span>
      ) : (
        <span className="flex items-center gap-1.5" style={{ color: "var(--fg)" }}>
          <i className="ph ph-floppy-disk" aria-hidden /> Draft saved {t} · {live ? "the live page is unchanged" : "not on the site"}
        </span>
      );
  } else
    status = (
      <span style={{ color: "var(--muted)" }}>
        {isNew ? "Not saved yet" : meta?.hasDraft ? "Unpublished changes saved" : live ? "Live on the site" : state === "hidden" ? "Hidden from the site" : "Draft · not on the site"}
      </span>
    );

  const canDraft = !busy && (isNew || dirty);
  const canPublish = !busy && (!live || dirty || Boolean(meta?.hasDraft));

  return (
    <div className="adm-savebar" role="region" aria-label="Save">
      <p className="adm-savebar-status m-0 min-w-0 truncate text-[13px]" aria-live="polite">
        {status}
      </p>
      <div className="adm-savebar-actions flex shrink-0 flex-wrap items-center gap-2">
        {live && onHide && (
          <button
            type="button"
            className="adm-btn adm-btn-ghost"
            onClick={onHide}
            disabled={busy}
            aria-label="Hide from site"
            title="Take it off the site; it stays here as Hidden"
          >
            <i className="ph ph-eye-slash" aria-hidden /> <span className="adm-savebar-hideLabel">Hide from site</span>
          </button>
        )}
        {dirty && !isNew && (
          <button type="button" className="adm-btn" onClick={onDiscardLocal} disabled={busy}>
            Discard
          </button>
        )}
        <button type="button" className="adm-btn" onClick={() => onSave("draft")} disabled={!canDraft}>
          {pendingIntent === "draft" ? <i className="ph ph-circle-notch adm-spin" aria-hidden /> : <i className="ph ph-floppy-disk" aria-hidden />}
          Save draft
        </button>
        <button type="button" className="adm-btn adm-btn-primary" onClick={() => onSave("publish")} disabled={!canPublish}>
          {pendingIntent === "publish" ? <i className="ph ph-circle-notch adm-spin" aria-hidden /> : <i className="ph ph-upload-simple" aria-hidden />}
          {live ? "Publish changes" : "Publish"}
        </button>
      </div>
    </div>
  );
}
