"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Modal built on the native <dialog> element: showModal() makes the rest of
 * the page inert (focus stays inside), Escape closes it, and focus returns to
 * the opener on close. Rendered in place so the .adm styles apply.
 */
export default function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = "lg",
  initialFocus,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  size?: "sm" | "lg";
  /** CSS selector of the element to focus when opened (defaults to the first focusable). */
  initialFocus?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
      if (initialFocus) d.querySelector<HTMLElement>(initialFocus)?.focus();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open, initialFocus]);

  // Restore focus to whatever opened the dialog.
  useEffect(() => {
    if (open) return;
    const el = opener.current as HTMLElement | null;
    if (el && typeof el.focus === "function" && document.contains(el)) el.focus();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`adm-dialog ${size === "sm" ? "adm-dialog-sm" : ""}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the backdrop (the dialog element itself, outside its box) closes it.
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          if (!inside) onClose();
        }
      }}
    >
      {open && (
        <div className="flex max-h-[calc(100dvh-50px)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b px-6 py-4" style={{ borderColor: "var(--line)" }}>
            <div className="flex flex-col gap-1">
              <h2 id={titleId} className="m-0 text-lg font-semibold" style={{ letterSpacing: "-0.01em" }}>
                {title}
              </h2>
              {description && (
                <p className="m-0 text-[13px]" style={{ color: "var(--muted)" }}>
                  {description}
                </p>
              )}
            </div>
            <button type="button" onClick={onClose} className="adm-btn adm-btn-icon" aria-label="Close dialog">
              <i className="ph ph-x" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}
