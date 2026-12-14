"use client";

import { useId } from "react";
import type { ControlProps } from "@/components/admin/ui";
import type { BlockInput, BlockKind, FieldErrors } from "@/lib/admin/types";

const KINDS: { value: BlockKind; label: string }[] = [
  { value: "p", label: "Paragraph" },
  { value: "h", label: "Heading" },
  { value: "q", label: "Quote" },
];

/**
 * The write-up as an ordered list of typed blocks. Stored as the string[]
 * lib/collection.ts parses: "## " heading, "> " quote, otherwise paragraph.
 * The first block is the lead paragraph.
 */
export default function BlockEditor({
  control,
  name,
  value,
  onChange,
  errors,
}: {
  control: ControlProps;
  name: string;
  value: BlockInput[];
  onChange: (v: BlockInput[]) => void;
  errors: FieldErrors;
}) {
  const uid = useId();

  const focusText = (i: number) => requestAnimationFrame(() => document.getElementById(`${uid}-text-${i}`)?.focus());
  const update = (i: number, patch: Partial<BlockInput>) => onChange(value.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
    requestAnimationFrame(() => document.getElementById(`${uid}-${d < 0 ? "up" : "down"}-${i + d}`)?.focus());
  };
  const insert = (at: number, kind: BlockKind) => {
    // A stable key so React keeps each block's text and focus when blocks move.
    const id = `n${crypto.randomUUID()}`;
    onChange([...value.slice(0, at), { id, kind, text: "" }, ...value.slice(at)]);
    focusText(at);
  };
  const remove = (i: number) => {
    onChange(value.filter((_, j) => j !== i));
    if (value.length > 1) focusText(Math.max(0, i - 1));
  };

  return (
    <div className="flex flex-col gap-2" id={control.id} tabIndex={-1} aria-describedby={control["aria-describedby"]}>
      {value.length === 0 && (
        <p className="m-0 rounded-2xl border border-dashed px-4 py-6 text-center" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
          No write-up yet. Start with the lead paragraph.
        </p>
      )}
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {value.map((b, i) => {
          const err = errors[`${name}.${i}.text`] || errors[`${name}.${i}`];
          const textId = `${uid}-text-${i}`;
          const lead = i === 0 && b.kind === "p";
          return (
            <li
              key={b.id ?? i}
              className="flex flex-col gap-2 rounded-2xl border p-3"
              style={{ borderColor: err ? "var(--adm-dangerLine)" : "var(--line)", background: "var(--bg)" }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono w-6 text-[12px]" style={{ color: "var(--muted)" }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <label htmlFor={`${uid}-kind-${i}`} className="sr-only">
                  Block {i + 1} type
                </label>
                <select
                  id={`${uid}-kind-${i}`}
                  className="adm-input adm-btn-sm w-auto"
                  style={{ minHeight: 30, padding: "2px 30px 2px 10px" }}
                  value={b.kind}
                  onChange={(e) => update(i, { kind: e.target.value as BlockKind })}
                >
                  {KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
                {lead && (
                  <span className="adm-label" style={{ color: "var(--accentText)" }}>
                    Lead paragraph
                  </span>
                )}
                <div className="ml-auto flex gap-1">
                  <button id={`${uid}-up-${i}`} type="button" className="adm-btn adm-btn-icon adm-btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move block ${i + 1} up`}>
                    <i className="ph ph-caret-up" aria-hidden />
                  </button>
                  <button id={`${uid}-down-${i}`} type="button" className="adm-btn adm-btn-icon adm-btn-sm" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={`Move block ${i + 1} down`}>
                    <i className="ph ph-caret-down" aria-hidden />
                  </button>
                  <button type="button" className="adm-btn adm-btn-icon adm-btn-sm" onClick={() => insert(i + 1, "p")} aria-label={`Insert a paragraph after block ${i + 1}`}>
                    <i className="ph ph-plus" aria-hidden />
                  </button>
                  <button type="button" className="adm-btn adm-btn-icon adm-btn-sm" onClick={() => remove(i)} aria-label={`Delete block ${i + 1}`}>
                    <i className="ph ph-trash" aria-hidden />
                  </button>
                </div>
              </div>
              <label htmlFor={textId} className="sr-only">
                Block {i + 1} text
              </label>
              {b.kind === "h" ? (
                <input
                  id={textId}
                  className="adm-input text-[16px] font-semibold"
                  value={b.text}
                  placeholder="Section heading (also listed in “On this page”)"
                  aria-invalid={err ? true : undefined}
                  onChange={(e) => update(i, { text: e.target.value })}
                />
              ) : (
                <textarea
                  id={textId}
                  className="adm-input"
                  rows={b.kind === "q" ? 2 : Math.min(10, Math.max(3, Math.ceil(b.text.length / 90)))}
                  style={b.kind === "q" ? { fontStyle: "italic", borderLeft: "3px solid var(--accentLine)" } : lead ? { fontSize: 15 } : undefined}
                  value={b.text}
                  placeholder={b.kind === "q" ? "Pull quote" : lead ? "The opening paragraph, shown larger" : "Paragraph"}
                  aria-invalid={err ? true : undefined}
                  onChange={(e) => update(i, { text: e.target.value })}
                />
              )}
              {err && <p className="adm-error m-0 text-[13px]">{err}</p>}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button key={k.value} type="button" className="adm-btn adm-btn-sm" onClick={() => insert(value.length, k.value)}>
            <i className="ph ph-plus" aria-hidden /> {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}
