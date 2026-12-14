"use client";

import { useState, type ReactNode } from "react";
import Dialog from "@/components/admin/Dialog";

/** "Delete X?" confirmation. `onConfirm` returns an error message to show, or null on success. */
export default function ConfirmDialog({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<string | null>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    if (pending) return;
    setError(null);
    onClose();
  };
  return (
    <Dialog open={open} onClose={close} title={title} size="sm" initialFocus="[data-cancel]">
      <div className="flex flex-col gap-5">
        <div style={{ color: "var(--body)" }}>{children}</div>
        {error && (
          <p role="alert" className="adm-error m-0 text-[13px]">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" data-cancel onClick={close} className="adm-btn" disabled={pending}>
            Cancel
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-dangerFill"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              setError(null);
              try {
                const err = await onConfirm();
                if (err) setError(err);
                else onClose();
              } catch {
                setError("Something went wrong. Nothing was deleted.");
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? <i className="ph ph-circle-notch adm-spin" aria-hidden /> : <i className="ph ph-trash" aria-hidden />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
