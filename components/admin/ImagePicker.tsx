"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Dialog from "@/components/admin/Dialog";
import { Thumb } from "@/components/admin/ui";
import { formatBytes } from "@/lib/admin/format";
import { uploadImage, type Stage } from "@/components/admin/upload";
import { getMediaLibrary } from "@/lib/admin/actions/media";
import type { MediaItem, UploadSection } from "@/lib/admin/types";

const STAGE_TEXT: Record<Stage, string> = {
  preparing: "Resizing…",
  uploading: "Uploading…",
  verifying: "Checking…",
};

const displayable = (m: MediaItem) => !/heic|heif/i.test(m.contentType);

/**
 * Choose an image from the media library (searchable by key) or upload a new
 * one. In `multiple` mode the dialog stays open so several can be added.
 */
export default function ImagePicker({
  open,
  onClose,
  onSelect,
  section,
  slug,
  multiple = false,
  selected = [],
  title = "Choose an image",
  uploadOnly = false,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
  section: UploadSection;
  slug: string;
  multiple?: boolean;
  /** Paths already chosen (shown as such). */
  selected?: string[];
  title?: string;
  /** Upload panel only (the Media screen's "Upload images"). */
  uploadOnly?: boolean;
}) {
  const [tabState, setTab] = useState<"library" | "upload">("library");
  const tab = uploadOnly ? "upload" : tabState;
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [uploads, setUploads] = useState<{ name: string; stage: Stage | "done" | "error"; message?: string }[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const searchId = useId();
  const fileId = useId();

  useEffect(() => {
    if (!open || uploadOnly) return;
    let alive = true;
    getMediaLibrary().then(
      (list) => {
        if (!alive) return;
        setItems(list);
        setLoadError(null);
      },
      () => {
        if (alive) setLoadError("Couldn't load the media library.");
      },
    );
    return () => {
      alive = false;
    };
  }, [open, uploadOnly]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = items ?? [];
    return needle ? list.filter((m) => m.key.toLowerCase().includes(needle)) : list;
  }, [items, q]);

  const choose = (m: MediaItem) => {
    onSelect(m);
    if (!multiple) close();
  };

  const close = () => {
    setUploads([]);
    setQ("");
    setTab("library");
    onClose();
  };

  const busy = uploads.some((u) => u.stage !== "done" && u.stage !== "error");

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files).slice(0, multiple ? 20 : 1);
    if (!list.length) return;
    setUploads(list.map((f) => ({ name: f.name, stage: "preparing" })));
    for (const [i, file] of list.entries()) {
      const set = (patch: Partial<(typeof uploads)[number]>) =>
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, ...patch } : x)));
      try {
        const item = await uploadImage(file, section, slug, (stage) => set({ stage }));
        set({ stage: "done" });
        setItems((cur) => [item, ...(cur ?? [])]);
        onSelect(item);
        // A single upload is the choice: close shortly after showing "Added".
        if (!multiple) setTimeout(close, 350);
      } catch (e) {
        set({ stage: "error", message: e instanceof Error ? e.message : "Upload failed." });
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <Dialog
      open={open}
      onClose={() => !busy && close()}
      title={title}
      description={
        uploadOnly
          ? "New images go into misc/. Uploading from a project or hackathon form files them under its slug instead."
          : multiple
            ? "Pick from the library or upload new images. Each one is added to the end of the list."
            : undefined
      }
    >
      <div className="flex flex-col gap-4">
        {!uploadOnly && (
        <div role="tablist" aria-label="Image source" className="flex gap-1 rounded-full border p-1" style={{ borderColor: "var(--line)", width: "fit-content" }}>
          {(["library", "upload"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`${fileId}-tab-${t}`}
              aria-selected={tab === t}
              aria-controls={`${fileId}-panel-${t}`}
              onClick={() => setTab(t)}
              className="adm-btn adm-btn-sm border-0"
              style={tab === t ? { background: "var(--surface2)" } : { color: "var(--muted)" }}
            >
              <i className={t === "library" ? "ph ph-squares-four" : "ph ph-upload-simple"} aria-hidden />
              {t === "library" ? "Media library" : "Upload new"}
            </button>
          ))}
        </div>
        )}

        {tab === "library" ? (
          <div role="tabpanel" id={`${fileId}-panel-library`} aria-labelledby={`${fileId}-tab-library`} className="flex flex-col gap-3">
            <label htmlFor={searchId} className="sr-only">
              Search by key
            </label>
            <div className="relative">
              <i className="ph ph-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--muted)" }} aria-hidden />
              <input
                id={searchId}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by key, e.g. raseed or hero"
                className="adm-input mono"
                style={{ paddingLeft: 34 }}
                autoFocus
              />
            </div>
            {loadError && <p className="adm-error m-0 text-[13px]">{loadError}</p>}
            {!items && !loadError && (
              <p className="m-0 flex items-center gap-2 text-[13px]" style={{ color: "var(--muted)" }}>
                <i className="ph ph-circle-notch adm-spin" aria-hidden /> Loading library…
              </p>
            )}
            {items && !shown.length && (
              <p className="m-0 py-8 text-center" style={{ color: "var(--muted)" }}>
                {items.length ? `No image keys match “${q}”.` : "The library is empty. Upload the first image."}
              </p>
            )}
            <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 min-[560px]:grid-cols-3 min-[800px]:grid-cols-4">
              {shown.map((m) => {
                const isSel = selected.includes(m.path);
                const ok = displayable(m);
                return (
                  <li key={m.key}>
                    <button
                      type="button"
                      onClick={() => choose(m)}
                      disabled={!ok || (multiple && isSel)}
                      aria-pressed={isSel}
                      title={ok ? m.key : "Browsers can't display this format"}
                      className="flex w-full flex-col gap-1.5 rounded-2xl border p-1.5 text-left disabled:cursor-not-allowed disabled:opacity-50"
                      style={{ borderColor: isSel ? "var(--accentLine)" : "var(--line)", background: isSel ? "var(--accentSoft)" : "transparent", transition: "border-color 160ms ease" }}
                    >
                      <Thumb src={m.path} className="aspect-[4/3] w-full" />
                      <span className="mono block truncate px-0.5 text-[11px]" style={{ color: "var(--fg)" }}>
                        {m.key.split("/").pop()}
                      </span>
                      <span className="mono block truncate px-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                        {isSel ? "✓ chosen" : `${m.width && m.height ? `${m.width}×${m.height} · ` : ""}${formatBytes(m.bytes)}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div role="tabpanel" id={`${fileId}-panel-upload`} aria-labelledby={`${fileId}-tab-upload`} className="flex flex-col gap-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (!busy) handleFiles(e.dataTransfer.files);
              }}
              className="flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-10 text-center"
              style={{ borderColor: dragOver ? "var(--accentLine)" : "var(--line)", background: dragOver ? "var(--accentSoft)" : "var(--bg)", transition: "background-color 160ms ease, border-color 160ms ease" }}
            >
              <i className="ph ph-image" style={{ fontSize: 28, color: "var(--muted)" }} aria-hidden />
              <p className="m-0" style={{ color: "var(--body)" }}>
                Drop {multiple ? "images" : "an image"} here, or
              </p>
              <label htmlFor={fileId} className="adm-btn adm-btn-primary cursor-pointer" aria-disabled={busy}>
                <i className="ph ph-upload-simple" aria-hidden /> Choose {multiple ? "files" : "a file"}
              </label>
              <input
                ref={fileRef}
                id={fileId}
                type="file"
                accept="image/*,.heic,.heif"
                multiple={multiple}
                disabled={busy}
                className="sr-only"
                onChange={(e) => e.target.files && handleFiles(e.target.files)}
              />
              <p className="m-0 max-w-[52ch] text-[12px]" style={{ color: "var(--muted)" }}>
                Photos are resized to 2400px on the long edge and saved as WebP before upload. SVG and GIF are kept as they are.
                Every upload gets a new, permanent address, so replacing an image means uploading a new one.
              </p>
            </div>
            {uploads.length > 0 && (
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-live="polite">
                {uploads.map((u, i) => (
                  <li key={i} className="flex items-start gap-2 text-[13px]">
                    <i
                      aria-hidden
                      className={
                        u.stage === "done" ? "ph-fill ph-check-circle" : u.stage === "error" ? "ph ph-warning-circle adm-error" : "ph ph-circle-notch adm-spin"
                      }
                      style={{ marginTop: 2, color: u.stage === "done" ? "var(--accentText)" : undefined }}
                    />
                    <span className="min-w-0">
                      <span className="mono">{u.name}</span>{" "}
                      <span className={u.stage === "error" ? "adm-error" : ""} style={u.stage === "error" ? undefined : { color: "var(--muted)" }}>
                        {u.stage === "done" ? "Added" : u.stage === "error" ? u.message : STAGE_TEXT[u.stage]}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {multiple && (
          <div className="flex justify-end border-t pt-4" style={{ borderColor: "var(--line)" }}>
            <button type="button" className="adm-btn" onClick={close} disabled={busy}>
              Done
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
