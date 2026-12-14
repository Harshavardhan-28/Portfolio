"use client";

import { useEffect, useRef, useState } from "react";
import ImagePicker from "@/components/admin/ImagePicker";
import { Thumb, type ControlProps } from "@/components/admin/ui";
import type { CaptionedImage, FieldErrors, UploadSection } from "@/lib/admin/types";

/** Ordered images, each with an optional caption: add (pick/upload), reorder, remove. */
export default function ImageListField({
  control,
  name,
  value,
  onChange,
  section,
  slug,
  errors,
  noun,
  captionPlaceholder,
}: {
  control: ControlProps;
  /** Form field name, used for per-item error keys like "gallery.2.caption". */
  name: string;
  value: CaptionedImage[];
  onChange: (v: CaptionedImage[]) => void;
  section: UploadSection;
  slug: string;
  errors: FieldErrors;
  noun: string;
  captionPlaceholder: (i: number) => string;
}) {
  const [open, setOpen] = useState(false);
  // Uploads finish one after another while the picker is open; read the latest list, not this render's.
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
    requestAnimationFrame(() => document.getElementById(`${name}-${d < 0 ? "up" : "down"}-${i + d}`)?.focus());
  };
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label={`${noun}s in order`}>
          {value.map((img, i) => {
            const capId = `${name}-${i}-caption`;
            const err = errors[`${name}.${i}.src`] || errors[`${name}.${i}.caption`] || errors[`${name}.${i}`];
            return (
              <li
                key={img.src}
                className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-start gap-3 rounded-2xl border p-2"
                style={{ borderColor: err ? "var(--adm-dangerLine)" : "var(--line)" }}
              >
                <div className="flex flex-col gap-0.5">
                  <button id={`${name}-up-${i}`} type="button" className="adm-btn adm-btn-icon adm-btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${noun} ${i + 1} up`}>
                    <i className="ph ph-caret-up" aria-hidden />
                  </button>
                  <button id={`${name}-down-${i}`} type="button" className="adm-btn adm-btn-icon adm-btn-sm" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${noun} ${i + 1} down`}>
                    <i className="ph ph-caret-down" aria-hidden />
                  </button>
                </div>
                <Thumb src={img.src} fit="contain" className="h-[72px] w-[108px]" />
                {/* Narrow screens: caption drops below the thumbnail row. */}
                <div className="col-span-4 row-start-2 flex min-w-0 flex-col gap-1.5 min-[640px]:col-span-1 min-[640px]:col-start-3 min-[640px]:row-start-1">
                  <label htmlFor={capId} className="mono flex justify-between gap-2 text-[12px]" style={{ color: "var(--muted)" }}>
                    <span>
                      {String(i + 1).padStart(2, "0")} · caption <span className="sr-only">for {img.src}</span>
                    </span>
                    <span className="truncate">{img.src.split("/").pop()}</span>
                  </label>
                  <input
                    id={capId}
                    className="adm-input"
                    value={img.caption}
                    placeholder={captionPlaceholder(i)}
                    aria-invalid={err ? true : undefined}
                    onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))}
                  />
                  {err && <p className="adm-error m-0 text-[13px]">{err}</p>}
                </div>
                <button type="button" className="adm-btn adm-btn-icon adm-btn-sm col-start-4 row-start-1 justify-self-end" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove ${noun} ${i + 1} from the list`}>
                  <i className="ph ph-x" aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <div>
        <button
          type="button"
          className="adm-btn adm-btn-sm"
          onClick={() => setOpen(true)}
          id={control.id}
          aria-describedby={control["aria-describedby"]}
          aria-haspopup="dialog"
          aria-label={`Add ${noun}s`}
        >
          <i className="ph ph-plus" aria-hidden /> Add {noun}s
        </button>
      </div>
      <ImagePicker
        open={open}
        onClose={() => setOpen(false)}
        multiple
        selected={value.map((v) => v.src)}
        onSelect={(m) => {
          current.current = latest(current.current, m.path);
          onChange(current.current);
        }}
        section={section}
        slug={slug}
        title={`Add ${noun}s`}
      />
    </div>
  );
}

// Several uploads can finish while the dialog is open; append without duplicates.
const latest = (value: CaptionedImage[], src: string) => (value.some((v) => v.src === src) ? value : [...value, { src, caption: "" }]);
