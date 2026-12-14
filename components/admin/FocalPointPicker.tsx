"use client";

import Image from "next/image";
import { useRef } from "react";
import type { ControlProps } from "@/components/admin/ui";

/** A crop as the public site draws it. `inner` reproduces the hero's parallax box (116% tall, 8% above). */
export type CropPreview = { label: string; aspect: string; width: number; inner?: boolean };

const WORDS: Record<string, number> = { left: 0, top: 0, center: 50, right: 100, bottom: 100 };

/** Parses a CSS object-position into x/y percentages (null when it can't be read). */
export function parsePosition(v: string, fallback: string): { x: number; y: number } {
  const parts = (v.trim() || fallback).toLowerCase().split(/\s+/).slice(0, 2);
  let x = 50;
  let y = 50;
  const num = (t: string) => (t.endsWith("%") ? Number(t.slice(0, -1)) : NaN);
  if (parts.length === 1) {
    const t = parts[0];
    if (t === "top" || t === "bottom") y = WORDS[t];
    else if (t in WORDS) x = WORDS[t];
    else if (!Number.isNaN(num(t))) x = num(t);
  } else {
    const [a, b] = parts;
    // "top center" / "bottom left": a vertical keyword first means swapped order.
    const swapped = (a === "top" || a === "bottom") && !(b === "top" || b === "bottom");
    const [h, vv] = swapped ? [b, a] : [a, b];
    x = h in WORDS ? WORDS[h] : Number.isNaN(num(h)) ? 50 : num(h);
    y = vv in WORDS ? WORDS[vv] : Number.isNaN(num(vv)) ? 50 : num(vv);
  }
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  return { x: clamp(x), y: clamp(y) };
}

/**
 * Click or drag on the image to set where the crop centres (CSS
 * object-position "X% Y%"); arrow keys nudge by 1% (Shift: 5%). The text
 * value stays editable, and the previews show the crops the site renders.
 */
export default function FocalPointPicker({
  control,
  src,
  value,
  onChange,
  fallback,
  previews,
}: {
  control: ControlProps;
  src: string | null;
  value: string;
  onChange: (v: string) => void;
  /** What the site uses when the value is empty. */
  fallback: string;
  previews: CropPreview[];
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const { x, y } = parsePosition(value, fallback);
  const effective = value.trim() || fallback;

  const setFrom = (clientX: number, clientY: number) => {
    const r = imgRef.current?.getBoundingClientRect();
    if (!r || !r.width || !r.height) return;
    const nx = Math.round(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
    const ny = Math.round(Math.min(100, Math.max(0, ((clientY - r.top) / r.height) * 100)));
    onChange(`${nx}% ${ny}%`);
  };

  if (!src) {
    return (
      <p className="m-0 text-[13px]" style={{ color: "var(--muted)" }}>
        Choose an image first to set its focal point.
      </p>
    );
  }

  return (
    <div className="grid gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-2">
        <div
          role="group"
          tabIndex={0}
          aria-label={`Focal point ${x}% across, ${y}% down. Arrow keys move it, Shift for bigger steps.`}
          className="relative w-fit max-w-full self-start overflow-hidden rounded-xl border"
          style={{ borderColor: "var(--line)" }}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 5 : 1;
            const d = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, number[]>)[e.key];
            if (!d) return;
            e.preventDefault();
            const c = (n: number) => Math.min(100, Math.max(0, n));
            onChange(`${c(x + d[0])}% ${c(y + d[1])}%`);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- needs the image's natural aspect and a ref for pointer maths */}
          <img
            ref={imgRef}
            src={src}
            alt=""
            draggable={false}
            className="block max-h-[300px] max-w-full select-none"
            style={{ touchAction: "none", cursor: "crosshair" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setFrom(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => e.buttons === 1 && setFrom(e.clientX, e.clientY)}
          />
          <span className="adm-focal" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            {...control}
            className="adm-input mono w-[160px]"
            value={value}
            placeholder={fallback}
            onChange={(e) => onChange(e.target.value)}
          />
          <button type="button" className="adm-btn adm-btn-sm" onClick={() => onChange("")} disabled={!value}>
            Use default
          </button>
          <span className="mono text-[12px]" style={{ color: "var(--muted)" }}>
            now: {effective}
          </span>
        </div>
        <p className="m-0 text-[12px]" style={{ color: "var(--muted)" }}>
          Click or drag on the photo, or focus it and use the arrow keys (Shift moves 5%).
        </p>
      </div>
      <div className="flex flex-wrap content-start gap-3" aria-label="Crop previews">
        {previews.map((p) => (
          <figure key={p.label} className="m-0 flex flex-col gap-1.5" style={{ width: p.width }}>
            <div className="relative w-full overflow-hidden rounded-xl border" style={{ aspectRatio: p.aspect, borderColor: "var(--line)", background: "var(--surface2)" }}>
              <div className="absolute left-0 w-full" style={p.inner ? { top: "-8%", height: "116%" } : { top: 0, height: "100%" }}>
                <Image src={src} alt="" fill unoptimized sizes={`${p.width}px`} className="object-cover" style={{ objectPosition: effective }} />
              </div>
            </div>
            <figcaption className="mono text-[11px] leading-tight" style={{ color: "var(--muted)" }}>
              {p.label}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
