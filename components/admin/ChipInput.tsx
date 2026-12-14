"use client";

import { useState } from "react";
import type { ControlProps } from "@/components/admin/ui";

/** Tags / stack: type and press Enter or comma to add; Backspace on empty removes the last. */
export default function ChipInput({
  control,
  value,
  onChange,
  placeholder,
  suggestions = [],
}: {
  control: ControlProps;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
}) {
  const [draft, setDraft] = useState("");
  const listId = `${control.id}-suggestions`;
  const add = (raw: string) => {
    const parts = raw.split(",").map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.some((x) => x.toLowerCase() === p.toLowerCase())) next.push(p);
    if (next.length !== value.length) onChange(next);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Added">
          {value.map((t, i) => (
            <li key={t} className="adm-chip">
              {t}
              <button
                type="button"
                className="flex size-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent hover:bg-[var(--line)]"
                style={{ color: "var(--muted)" }}
                aria-label={`Remove ${t}`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <i className="ph ph-x" style={{ fontSize: 12 }} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        {...control}
        className="adm-input"
        value={draft}
        list={suggestions.length ? listId : undefined}
        placeholder={placeholder ?? "Type and press Enter"}
        onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
      />
      {suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions.filter((s) => !value.includes(s)).map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
}
