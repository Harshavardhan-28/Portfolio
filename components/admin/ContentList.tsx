"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import { StateBadge } from "@/components/admin/Status";
import { RelativeTime, Thumb } from "@/components/admin/ui";
import { deleteProject, moveProject, setProjectVisibility } from "@/lib/admin/actions/projects";
import { deleteAchievement, moveAchievement, setAchievementVisibility } from "@/lib/admin/actions/achievements";
import type { ActionResult, ListRow, VisibilityResult } from "@/lib/admin/types";

const ACTIONS: Record<
  "projects" | "hackathons",
  {
    move: (id: string, dir: "up" | "down") => Promise<ActionResult>;
    remove: (id: string) => Promise<ActionResult>;
    visibility: (id: string, visible: boolean) => Promise<VisibilityResult>;
    noun: string;
    deleteNote: string;
  }
> = {
  projects: {
    move: moveProject,
    remove: deleteProject,
    visibility: setProjectVisibility,
    noun: "project",
    deleteNote: "Its page goes away and any hackathon linked to it loses the link. Its images stay in the media library.",
  },
  hackathons: {
    move: moveAchievement,
    remove: deleteAchievement,
    visibility: setAchievementVisibility,
    noun: "hackathon",
    deleteNote: "Its page goes away. Its images stay in the media library.",
  },
};

/**
 * Rows in display order with reorder (up/down), Hide/Publish, delete and links.
 * Public order = this order, minus the rows that aren't published (shown dimmed).
 */
export default function ContentList({ kind, rows }: { kind: "projects" | "hackathons"; rows: ListRow[] }) {
  const a = ACTIONS[kind];
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ListRow | null>(null);
  const [announce, setAnnounce] = useState("");

  const move = (row: ListRow, dir: "up" | "down", index: number) => {
    setBusyId(row.id);
    setError(null);
    start(async () => {
      const res = await a.move(row.id, dir);
      if (!res.ok) setError(res.message);
      else setAnnounce(`${row.title} moved to position ${dir === "up" ? index : index + 2} of ${rows.length}.`);
      setBusyId(null);
      // Keep keyboard focus on the same control after the row moves.
      requestAnimationFrame(() => document.getElementById(`move-${dir}-${row.id}`)?.focus());
    });
  };

  const toggle = (row: ListRow) => {
    const visible = row.state !== "published";
    setBusyId(row.id);
    setError(null);
    start(async () => {
      const res = await a.visibility(row.id, visible);
      if (!res.ok) setError(res.message);
      else setAnnounce(`${row.title} is now ${visible ? "published" : "hidden from the site"}.`);
      setBusyId(null);
      requestAnimationFrame(() => document.getElementById(`vis-${row.id}`)?.focus());
    });
  };

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {error && (
        <p role="alert" className="adm-error mb-3 text-[13px]">
          {error}
        </p>
      )}
      <ol className="adm-card m-0 flex list-none flex-col p-2" aria-label={`${a.noun}s in display order`}>
        {rows.map((row, i) => (
          <li
            key={row.id}
            className={`${row.state === "published" ? "" : "adm-row-off "}grid grid-cols-[auto_64px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-2xl px-2 py-2 min-[700px]:grid-cols-[auto_88px_minmax(0,1fr)_auto] min-[700px]:gap-4`}
            style={{ borderTop: i ? "1px solid var(--line)" : undefined, opacity: busyId === row.id ? 0.6 : 1, transition: "opacity 160ms ease" }}
          >
            <div className="flex flex-col gap-0.5">
              <button
                id={`move-up-${row.id}`}
                type="button"
                className="adm-btn adm-btn-icon adm-btn-sm"
                aria-label={`Move ${row.title} up`}
                disabled={i === 0 || pending}
                onClick={() => move(row, "up", i)}
              >
                <i className="ph ph-caret-up" aria-hidden />
              </button>
              <button
                id={`move-down-${row.id}`}
                type="button"
                className="adm-btn adm-btn-icon adm-btn-sm"
                aria-label={`Move ${row.title} down`}
                disabled={i === rows.length - 1 || pending}
                onClick={() => move(row, "down", i)}
              >
                <i className="ph ph-caret-down" aria-hidden />
              </button>
            </div>
            <Thumb src={row.image} className="adm-row-content aspect-[4/3] w-full" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="adm-row-content flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="mono text-[12px]" style={{ color: "var(--muted)" }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <Link href={row.editHref} className="adm-hoverAccent truncate text-[15px] font-semibold">
                  {row.title}
                </Link>
              </div>
              {/* The badge stays full strength on dimmed rows: it says why the row is dimmed. */}
              <div className="my-0.5">
                <StateBadge state={row.state} hasDraft={row.hasDraft} />
              </div>
              <span className="adm-row-content truncate text-[13px]" style={{ color: "var(--accentText)" }}>
                {row.fact}
              </span>
              <span className="adm-row-content mono text-[12px]" style={{ color: "var(--muted)" }}>
                {row.id} · updated <RelativeTime iso={row.updatedAt} />
              </span>
            </div>
            {/* Narrow screens: actions sit under the text so titles keep their width. */}
            <div className="col-start-3 flex flex-wrap items-center gap-1.5 min-[700px]:col-start-4 min-[700px]:justify-end">
              <Link href={row.editHref} className="adm-btn adm-btn-sm" aria-label={`Edit ${row.title}`}>
                <i className="ph ph-pencil-simple" aria-hidden />
                <span>Edit</span>
              </Link>
              <button
                id={`vis-${row.id}`}
                type="button"
                className="adm-btn adm-btn-sm"
                disabled={pending}
                onClick={() => toggle(row)}
                aria-label={row.state === "published" ? `Hide ${row.title} from the site` : `Publish ${row.title}`}
              >
                <i className={row.state === "published" ? "ph ph-eye-slash" : "ph ph-eye"} aria-hidden />
                {row.state === "published" ? "Hide" : "Publish"}
              </button>
              {row.state === "published" ? (
                <a href={row.publicHref} target="_blank" rel="noopener" className="adm-btn adm-btn-sm adm-btn-icon" aria-label={`View ${row.title} on the site (new tab)`}>
                  <i className="ph ph-arrow-square-out" aria-hidden />
                </a>
              ) : (
                <span className="adm-btn adm-btn-sm adm-btn-icon" aria-hidden title="Not on the site" style={{ opacity: 0.35, cursor: "default" }}>
                  <i className="ph ph-arrow-square-out" />
                </span>
              )}
              <button type="button" className="adm-btn adm-btn-sm adm-btn-icon adm-btn-danger" aria-label={`Delete ${row.title}`} onClick={() => setConfirm(row)}>
                <i className="ph ph-trash" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Delete “${confirm?.title ?? ""}”?`}
        confirmLabel={`Delete ${a.noun}`}
        onConfirm={async () => {
          const res = await a.remove(confirm!.id);
          return res.ok ? null : res.message;
        }}
      >
        <p className="m-0">
          This permanently deletes the {a.noun} <strong>{confirm?.title}</strong> (<span className="mono">{confirm?.id}</span>). {a.deleteNote}
        </p>
      </ConfirmDialog>
    </>
  );
}
