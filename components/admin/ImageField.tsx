"use client";

import { useState } from "react";
import ImagePicker from "@/components/admin/ImagePicker";
import { Thumb, type ControlProps } from "@/components/admin/ui";
import type { UploadSection } from "@/lib/admin/types";

/** One image (site path) with Choose / Replace / Remove. */
export default function ImageField({
  control,
  value,
  onChange,
  section,
  slug,
  label,
  removable = true,
  fit = "cover",
}: {
  control: ControlProps;
  value: string | null;
  onChange: (v: string | null) => void;
  section: UploadSection;
  slug: string;
  label: string;
  removable?: boolean;
  fit?: "cover" | "contain";
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Thumb src={value} fit={fit} className="h-[84px] w-[128px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="mono truncate text-[12px]" style={{ color: value ? "var(--body)" : "var(--muted)" }}>
          {value ?? "No image chosen"}
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="adm-btn adm-btn-sm"
            onClick={() => setOpen(true)}
            id={control.id}
            aria-describedby={control["aria-describedby"]}
            aria-haspopup="dialog"
            aria-label={`${value ? "Replace" : "Choose"} ${label.toLowerCase()}`}
          >
            <i className={value ? "ph ph-swap" : "ph ph-image"} aria-hidden />
            {value ? "Replace" : "Choose image"}
          </button>
          {value && removable && (
            <button type="button" className="adm-btn adm-btn-sm" onClick={() => onChange(null)} aria-label={`Remove ${label.toLowerCase()}`}>
              <i className="ph ph-x" aria-hidden /> Remove
            </button>
          )}
        </div>
      </div>
      <ImagePicker
        open={open}
        onClose={() => setOpen(false)}
        onSelect={(m) => onChange(m.path)}
        section={section}
        slug={slug}
        selected={value ? [value] : []}
        title={`Choose ${label.toLowerCase()}`}
      />
    </div>
  );
}
