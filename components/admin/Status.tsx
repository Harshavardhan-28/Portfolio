"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import { RelativeTime } from "@/components/admin/ui";
import type { ContentState, EditorMeta } from "@/lib/admin/types";

const BADGE: Record<ContentState, { label: string; icon: string; className: string }> = {
  published: { label: "Published", icon: "ph-fill ph-circle", className: "adm-badge adm-badge-published" },
  hidden: { label: "Hidden", icon: "ph ph-eye-slash", className: "adm-badge adm-badge-hidden" },
  draft: { label: "Draft", icon: "ph ph-pencil-simple-line", className: "adm-badge adm-badge-draft" },
};

/** "Published" / "Hidden" / "Draft", plus "Unpublished changes" when a published row has a pending draft. */
export function StateBadge({ state, hasDraft = false }: { state: ContentState; hasDraft?: boolean }) {
  const b = BADGE[state];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={b.className}>
        <i className={b.icon} style={{ fontSize: state === "published" ? 7 : 12 }} aria-hidden />
        {b.label}
      </span>
      {hasDraft && (
        <span className="adm-badge adm-badge-pending">
          <i className="ph ph-clock-counter-clockwise" style={{ fontSize: 12 }} aria-hidden />
          Unpublished changes
        </span>
      )}
    </span>
  );
}

/** Shown on the form when the row has saved-but-unpublished edits. */
export function DraftBanner({
  meta,
  noun,
  busy,
  onPublish,
  onDiscard,
}: {
  meta: EditorMeta;
  noun: string;
  busy: boolean;
  onPublish: () => void;
  /** Returns an error message, or null when the draft was discarded. */
  onDiscard: () => Promise<string | null>;
}) {
  const [confirm, setConfirm] = useState(false);
  if (!meta.hasDraft) return null;
  const live = meta.state === "published";
  return (
    <div role="status" className="adm-banner mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="m-0 flex min-w-0 items-start gap-2">
        <i className="ph ph-clock-counter-clockwise mt-0.5 shrink-0" style={{ fontSize: 17, color: "var(--accentText)" }} aria-hidden />
        <span>
          You have unpublished changes saved {meta.draftUpdatedAt ? <RelativeTime iso={meta.draftUpdatedAt} /> : "earlier"}.{" "}
          {live ? "The live page still shows the published version." : `This ${noun} is hidden, so nothing is on the site.`}
        </span>
      </p>
      <div className="flex shrink-0 gap-2">
        <button type="button" className="adm-btn adm-btn-sm" onClick={onPublish} disabled={busy}>
          <i className="ph ph-upload-simple" aria-hidden /> {live ? "Publish changes" : "Publish"}
        </button>
        <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={() => setConfirm(true)} disabled={busy}>
          Discard draft
        </button>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Discard unpublished changes?"
        confirmLabel="Discard draft"
        onConfirm={onDiscard}
      >
        <p className="m-0">
          The saved draft is deleted and the form goes back to {live ? "what's live on the site" : "the last saved version"}. This can&apos;t be undone.
        </p>
      </ConfirmDialog>
    </div>
  );
}
