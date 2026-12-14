"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import ImagePicker from "@/components/admin/ImagePicker";
import { EmptyState, PageHeader, Thumb } from "@/components/admin/ui";
import { addPhoto, deletePhoto, movePhoto, updatePhotoAlt } from "@/lib/admin/actions/photos";
import type { PhotoRow } from "@/lib/admin/types";

/** The home page's social gallery: add, alt text, reorder, remove. */
export default function PhotosManager({ photos }: { photos: PhotoRow[] }) {
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ photo: PhotoRow; index: number } | null>(null);
  const [pending, start] = useTransition();
  const [announce, setAnnounce] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, done?: string, focusId?: string) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.message ?? "Something went wrong.");
      else if (done) setAnnounce(done);
      if (focusId) requestAnimationFrame(() => document.getElementById(focusId)?.focus());
    });

  const addButton = (
    <button type="button" className="adm-btn adm-btn-primary" onClick={() => setPicker(true)} aria-haspopup="dialog">
      <i className="ph ph-plus" aria-hidden /> Add photo
    </button>
  );

  return (
    <>
      <PageHeader
        label="Photos"
        title="Social gallery"
        description="The fan of photos in the home page's “What's up on socials” section, left to right in this order. Removing a photo keeps the image in the media library."
        actions={addButton}
      />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {error && (
        <p role="alert" className="adm-error mb-3 text-[13px]">
          {error}
        </p>
      )}
      {photos.length === 0 ? (
        <EmptyState icon="ph-images" title="No photos yet" action={addButton}>
          The section is empty on the home page until you add a photo.
        </EmptyState>
      ) : (
        <ol className="m-0 grid list-none gap-3 p-0 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3" aria-label="Photos in fan order">
          {photos.map((p, i) => (
            <PhotoCard
              key={p.id}
              photo={p}
              index={i}
              total={photos.length}
              disabled={pending}
              onMove={(dir) => run(() => movePhoto(p.id, dir), `Photo ${i + 1} moved ${dir}.`, `photo-${dir}-${p.id}`)}
              onSaveAlt={(alt) => run(() => updatePhotoAlt(p.id, { alt }), "Alt text saved.")}
              onRemove={() => setConfirm({ photo: p, index: i })}
            />
          ))}
        </ol>
      )}

      <ImagePicker
        open={picker}
        onClose={() => setPicker(false)}
        section="socials"
        slug=""
        selected={photos.map((p) => p.src)}
        title="Add a photo to the social gallery"
        onSelect={(m) => run(() => addPhoto({ src: m.path, alt: "" }), "Photo added at the end.")}
      />
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Remove photo ${confirm ? confirm.index + 1 : ""}?`}
        confirmLabel="Remove photo"
        onConfirm={async () => {
          const res = await deletePhoto(confirm!.photo.id);
          return res.ok ? null : res.message;
        }}
      >
        <p className="m-0">
          This takes <strong>{confirm?.photo.alt || `Photo ${confirm ? confirm.index + 1 : ""}`}</strong> (<span className="mono break-all">{confirm?.photo.src}</span>) out of the social gallery. The image stays in the media library.
        </p>
      </ConfirmDialog>
    </>
  );
}

function PhotoCard({
  photo,
  index,
  total,
  disabled,
  onMove,
  onSaveAlt,
  onRemove,
}: {
  photo: PhotoRow;
  index: number;
  total: number;
  disabled: boolean;
  onMove: (dir: "up" | "down") => void;
  onSaveAlt: (alt: string) => void;
  onRemove: () => void;
}) {
  const [alt, setAlt] = useState(photo.alt);
  const changed = alt.trim() !== photo.alt;
  const altId = `photo-alt-${photo.id}`;
  return (
    <li className="adm-card flex flex-col gap-3 p-3">
      <div className="relative">
        <Thumb src={photo.src} alt={photo.alt} className="aspect-[3/4] w-full rounded-2xl" />
        <span className="mono absolute left-2 top-2 rounded-xl px-2 py-1 text-[12px]" style={{ background: "var(--glass)", backdropFilter: "blur(12px)" }}>
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
      </div>
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed) onSaveAlt(alt.trim());
        }}
      >
        <label htmlFor={altId} className="font-medium">
          Alt text
        </label>
        <div className="flex gap-2">
          <input id={altId} className="adm-input" value={alt} maxLength={300} placeholder={`Social photo ${index + 1}`} onChange={(e) => setAlt(e.target.value)} />
          <button type="submit" className="adm-btn" disabled={!changed || disabled}>
            Save
          </button>
        </div>
        <p className="m-0 text-[12px]" style={{ color: "var(--muted)" }}>
          Describes the photo for screen readers. Empty reads “Social photo {index + 1}”.
        </p>
      </form>
      <div className="flex items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--line)" }}>
        <div className="flex gap-1">
          <button id={`photo-up-${photo.id}`} type="button" className="adm-btn adm-btn-sm" disabled={index === 0 || disabled} onClick={() => onMove("up")} aria-label={`Move photo ${index + 1} left`}>
            <i className="ph ph-arrow-left" aria-hidden /> Left
          </button>
          <button id={`photo-down-${photo.id}`} type="button" className="adm-btn adm-btn-sm" disabled={index === total - 1 || disabled} onClick={() => onMove("down")} aria-label={`Move photo ${index + 1} right`}>
            Right <i className="ph ph-arrow-right" aria-hidden />
          </button>
        </div>
        <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={onRemove} aria-label={`Remove photo ${index + 1} from the gallery`}>
          <i className="ph ph-trash" aria-hidden /> Remove
        </button>
      </div>
    </li>
  );
}
