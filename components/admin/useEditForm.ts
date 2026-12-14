"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { EditorMeta, FieldErrors, SaveIntent, SaveResult } from "@/lib/admin/types";

/** The last thing that happened to the row, for the save bar. */
export type LastEvent = { at: string; kind: SaveIntent | "hidden" | "discarded" };

/**
 * Client state for an edit form: the working copy, the last saved copy (for
 * the dirty check — a saved draft counts as saved), field errors from the
 * server, the row's server-side meta (published / hidden / draft, pending
 * draft), and a guard that asks before leaving with unsaved changes.
 */
export function useEditForm<T extends object>(
  initial: T,
  initialMeta: EditorMeta | null,
  save: (value: T, intent: SaveIntent) => Promise<SaveResult>,
  onSaved?: (res: Extract<SaveResult, { ok: true }>) => void,
  /** Set when arriving right after a save that changed the URL (create / slug rename). */
  justSaved: LastEvent | null = null,
) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [meta, setMeta] = useState(initialMeta);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [last, setLast] = useState<LastEvent | null>(justSaved);
  const [pendingIntent, setPendingIntent] = useState<SaveIntent | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);

  const set = <K extends keyof T>(key: K, v: T[K]) => setValue((s) => ({ ...s, [key]: v }));

  const submit = (intent: SaveIntent) => {
    if (pending) return;
    setPendingIntent(intent);
    start(async () => {
      setMessage(null);
      let res: SaveResult;
      try {
        res = await save(value, intent);
      } catch {
        res = { ok: false, message: "Couldn't save: the server didn't respond. Your changes are still here; try again.", errors: {} };
      }
      setPendingIntent(null);
      if (res.ok) {
        setErrors({});
        setSaved(value);
        setMeta(res.meta);
        setLast({ at: res.savedAt, kind: res.kind });
        onSaved?.(res);
      } else {
        setErrors(res.errors);
        setMessage(res.message);
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>('.adm [aria-invalid="true"], .adm [data-invalid] :is(input, select, textarea, button, [tabindex])')
            ?.focus(),
        );
      }
    });
  };

  /** Throw away unsaved local edits. */
  const discard = () => {
    setValue(saved);
    setErrors({});
    setMessage(null);
  };

  /** Replace everything with server state (after discarding a draft, hiding, …). */
  const reset = (next: { input?: T; meta: EditorMeta; event: LastEvent["kind"] }) => {
    if (next.input) {
      setValue(next.input);
      setSaved(next.input);
      setErrors({});
      setMessage(null);
    }
    setMeta(next.meta);
    setLast({ at: new Date().toISOString(), kind: next.event });
  };

  useUnsavedGuard(dirty && !pending);

  // Drop the one-shot ?saved= from the address so a reload doesn't claim a fresh save.
  useEffect(() => {
    if (justSaved && location.search.includes("saved=")) window.history.replaceState(null, "", location.pathname);
  }, [justSaved]);

  // Cmd/Ctrl+S saves a draft (never changes what's public).
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        submitRef.current("draft");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return { value, set, errors, message, last, meta, pending, pendingIntent, dirty, submit, discard, reset, setMessage };
}

/** Warns before a reload/close or an in-app link click while `active`. */
export function useUnsavedGuard(active: boolean) {
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!activeRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    // Capture phase on document runs before Next's <Link> handler on the anchor.
    const onClick = (e: MouseEvent) => {
      if (!activeRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search) return;
      if (!window.confirm("You have unsaved changes. Leave this page without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
}
