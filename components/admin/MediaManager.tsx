"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Dialog from "@/components/admin/Dialog";
import ImagePicker from "@/components/admin/ImagePicker";
import { EmptyState, PageHeader, RelativeTime, Thumb } from "@/components/admin/ui";
import { formatBytes } from "@/lib/admin/format";
import { deleteMedia } from "@/lib/admin/actions/media";
import type { MediaItem, MediaUsage } from "@/lib/admin/types";

type Filter = "all" | "unused";

/** Everything in the bucket: sizes, where each image is used, copy path, delete (only when unused). */
export default function MediaManager({ items, usage }: { items: MediaItem[]; usage: Record<string, MediaUsage[]> }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [upload, setUpload] = useState(false);
  const [target, setTarget] = useState<MediaItem | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((m) => (!needle || m.key.toLowerCase().includes(needle)) && (filter === "all" || !usage[m.path]?.length));
  }, [items, q, filter, usage]);
  const unused = items.filter((m) => !usage[m.path]?.length).length;
  const total = items.reduce((n, m) => n + m.bytes, 0);

  const copy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopied(path);
      setTimeout(() => setCopied((c) => (c === path ? null : c)), 1600);
    } catch {
      window.prompt("Copy this path:", path);
    }
  };

  return (
    <>
      <PageHeader
        label="Media"
        title="Media library"
        description={`${items.length} images · ${formatBytes(total)} in the images bucket. Each image has a permanent address (cached for a year), so an image in use can't be deleted.`}
        actions={
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setUpload(true)} aria-haspopup="dialog">
            <i className="ph ph-upload-simple" aria-hidden /> Upload images
          </button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="media-search" className="sr-only">
            Search by key
          </label>
          <i className="ph ph-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--muted)" }} aria-hidden />
          <input id="media-search" type="search" className="adm-input mono" style={{ paddingLeft: 34 }} placeholder="Search by key" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div role="radiogroup" aria-label="Show" className="flex gap-1 rounded-full border p-1" style={{ borderColor: "var(--line)" }}>
          {(
            [
              ["all", `All ${items.length}`],
              ["unused", `Unused ${unused}`],
            ] as const
          ).map(([val, label]) => (
            <button key={val} type="button" role="radio" aria-checked={filter === val} onClick={() => setFilter(val)} className="adm-btn adm-btn-sm border-0" style={filter === val ? { background: "var(--surface2)" } : { color: "var(--muted)" }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState icon="ph-image-square" title="No images yet">
          Upload images here or from any image field.
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState icon="ph-magnifying-glass" title="Nothing matches">
          {filter === "unused" ? "Every image is in use." : `No image keys contain “${q}”.`}
        </EmptyState>
      ) : (
        <ul className="m-0 grid list-none gap-3 p-0 min-[600px]:grid-cols-2 min-[1000px]:grid-cols-3">
          {shown.map((m) => {
            const uses = usage[m.path] ?? [];
            return (
              <li key={m.key} className="adm-card flex flex-col gap-3 p-3">
                <Thumb src={m.path} fit="contain" className="aspect-[16/10] w-full rounded-2xl" />
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="mono break-all text-[12px] leading-snug" style={{ color: "var(--fg)" }}>
                    {m.key}
                  </span>
                  <span className="mono text-[12px]" style={{ color: "var(--muted)" }}>
                    {m.width && m.height ? `${m.width}×${m.height}` : "size unknown"} · {formatBytes(m.bytes)} · {m.contentType.replace("image/", "")} · <RelativeTime iso={m.createdAt} />
                  </span>
                </div>
                <div className="text-[13px]">
                  {uses.length ? (
                    <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label={`Where ${m.key} is used`}>
                      {uses.map((u) => (
                        <li key={`${u.kind}-${u.id}-${u.field}`} className="truncate">
                          <span style={{ color: "var(--muted)" }}>{u.field} of </span>
                          <Link href={u.href} className="adm-underline" style={{ color: "var(--accentText)" }}>
                            {u.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span style={{ color: "var(--muted)" }}>Not used anywhere</span>
                  )}
                </div>
                <div className="mt-auto flex gap-2 border-t pt-3" style={{ borderColor: "var(--line)" }}>
                  <button type="button" className="adm-btn adm-btn-sm flex-1" onClick={() => copy(m.path)} aria-label={`Copy path of ${m.key}`}>
                    <i className={copied === m.path ? "ph ph-check" : "ph ph-copy"} aria-hidden />
                    {copied === m.path ? "Copied" : "Copy path"}
                  </button>
                  <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={() => setTarget(m)} aria-label={`Delete ${m.key}`}>
                    <i className="ph ph-trash" aria-hidden /> Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="sr-only" aria-live="polite">
        {copied ? `Copied ${copied}` : ""}
      </p>

      <ImagePicker
        open={upload}
        onClose={() => {
          setUpload(false);
          router.refresh();
        }}
        uploadOnly
        multiple
        section="misc"
        slug=""
        title="Upload images"
        onSelect={() => {}}
      />
      <DeleteMediaDialog item={target} usage={target ? usage[target.path] ?? [] : []} onClose={() => setTarget(null)} />
    </>
  );
}

function DeleteMediaDialog({ item, usage, onClose }: { item: MediaItem | null; usage: MediaUsage[]; onClose: () => void }) {
  const [pending, setPending] = useState(false);
  const [refused, setRefused] = useState<{ message: string; usages: MediaUsage[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    if (pending) return;
    setRefused(null);
    setError(null);
    onClose();
  };
  // Show the refusal up front when we already know the image is in use; the server re-checks either way.
  const blockers = refused?.usages ?? usage;
  return (
    <Dialog open={!!item} onClose={close} title={`Delete ${item?.key.split("/").pop() ?? ""}?`} size="sm" initialFocus="[data-cancel]">
      <div className="flex flex-col gap-4">
        <p className="mono m-0 break-all text-[12px]" style={{ color: "var(--muted)" }}>
          {item?.key}
        </p>
        {blockers.length > 0 ? (
          <div role="alert" className="flex flex-col gap-2">
            <p className="adm-error m-0 font-medium">{refused?.message ?? "This image is still in use, so it can't be deleted. Remove it from these first:"}</p>
            <ul className="m-0 flex flex-col gap-1 pl-5">
              {blockers.map((u) => (
                <li key={`${u.kind}-${u.id}-${u.field}`}>
                  {u.field} of{" "}
                  <Link href={u.href} onClick={close} style={{ color: "var(--accentText)" }}>
                    {u.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="m-0" style={{ color: "var(--body)" }}>
            This removes the image from the bucket and the library for good. Nothing on the site uses it.
          </p>
        )}
        {error && (
          <p role="alert" className="adm-error m-0 text-[13px]">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" data-cancel className="adm-btn" onClick={close} disabled={pending}>
            {blockers.length ? "Close" : "Cancel"}
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-dangerFill"
            disabled={pending}
            onClick={async () => {
              if (!item) return;
              setPending(true);
              setError(null);
              try {
                const res = await deleteMedia(item.path);
                if (res.ok) {
                  setPending(false);
                  close();
                  return;
                }
                if (res.usages?.length) setRefused({ message: res.message, usages: res.usages });
                else setError(res.message);
              } catch {
                setError("Couldn't delete it. Nothing was changed.");
              }
              setPending(false);
            }}
          >
            {pending ? <i className="ph ph-circle-notch adm-spin" aria-hidden /> : <i className="ph ph-trash" aria-hidden />}
            {blockers.length ? "Re-check and delete" : "Delete image"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
