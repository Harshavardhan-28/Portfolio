"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";

// Small building blocks shared by the dashboard screens.

export function PageHeader({
  label,
  title,
  description,
  actions,
  back,
  badge,
}: {
  label: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
  /** Shown beside the title (e.g. the Published / Hidden / Draft badge). */
  badge?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        {back && (
          <Link href={back.href} className="adm-label flex w-fit items-center gap-1.5">
            <i className="ph ph-arrow-left" aria-hidden /> {back.label}
          </Link>
        )}
        {!back && <span className="adm-label">{label}</span>}
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="m-0 min-w-0 truncate text-[32px] font-semibold" style={{ letterSpacing: "-0.03em", lineHeight: 1.1 }}>
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="m-0 max-w-[68ch]" style={{ color: "var(--muted)" }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A labelled group of fields. */
export function Group({ title, description, children, id }: { title: string; description?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="adm-card grid gap-6 p-4 min-[700px]:p-6 min-[1100px]:grid-cols-[220px_minmax(0,1fr)] min-[1100px]:gap-8">
      <div className="flex flex-col gap-1.5">
        <h2 id={id ? `${id}-title` : undefined} className="adm-label m-0" style={{ color: "var(--fg)" }}>
          {title}
        </h2>
        {description && (
          <p className="m-0 text-[13px]" style={{ color: "var(--muted)" }}>
            {description}
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </section>
  );
}

export type ControlProps = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

/** Label + control + help text + error. The control gets its id/aria props from the render function. */
export function Field({
  id,
  label,
  help,
  error,
  optional,
  children,
}: {
  id: string;
  label: string;
  help?: ReactNode;
  error?: string;
  optional?: boolean;
  children: (props: ControlProps) => ReactNode;
}) {
  const describedBy = [help && `${id}-help`, error && `${id}-err`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-field={id} data-invalid={error ? "" : undefined}>
      <label htmlFor={id} className="flex items-baseline gap-2 font-medium">
        {label}
        {optional && (
          <span className="text-[12px] font-normal" style={{ color: "var(--muted)" }}>
            optional
          </span>
        )}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {error && (
        <p id={`${id}-err`} className="adm-error m-0 flex items-start gap-1.5 text-[13px]">
          <i className="ph ph-warning-circle" style={{ fontSize: 15, marginTop: 2 }} aria-hidden />
          {error}
        </p>
      )}
      {help && (
        <p id={`${id}-help`} className="m-0 text-[13px]" style={{ color: "var(--muted)" }}>
          {help}
        </p>
      )}
    </div>
  );
}

/** Bucket image thumbnail. Unoptimised on purpose: the admin shouldn't spend image transformations. */
export function Thumb({ src, alt = "", className = "", fit = "cover" }: { src: string | null; alt?: string; className?: string; fit?: "cover" | "contain" }) {
  const displayable = src && !/\.(heic|heif)$/i.test(src);
  return (
    <div className={`adm-thumb shrink-0 ${className}`}>
      {displayable ? (
        <Image src={src} alt={alt} fill unoptimized sizes="200px" style={{ objectFit: fit }} />
      ) : (
        <div className="flex h-full w-full items-center justify-center" style={{ color: "var(--muted)" }} title={src ? "Preview not available" : "No image"}>
          <i className={src ? "ph ph-file-image" : "ph ph-image"} style={{ fontSize: 20 }} aria-hidden />
        </div>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="adm-card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <i className={`ph ${icon}`} style={{ fontSize: 28, color: "var(--muted)" }} aria-hidden />
      <h2 className="m-0 text-lg font-semibold">{title}</h2>
      {children && (
        <p className="m-0 max-w-[48ch]" style={{ color: "var(--muted)" }}>
          {children}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// "Now" for relative times: read once per minute at most, cached so
// useSyncExternalStore sees a stable snapshot; 0 on the server.
let nowCache = 0;
const subscribeMinute = (cb: () => void) => {
  const t = setInterval(() => {
    nowCache = Date.now();
    cb();
  }, 60_000);
  return () => clearInterval(t);
};
const getNow = () => (nowCache ||= Date.now());

/** "3 min ago" (rendered on the client only, so server and client markup agree). */
export function RelativeTime({ iso }: { iso: string }) {
  const now = useSyncExternalStore(subscribeMinute, getNow, () => 0);
  const d = new Date(iso);
  const title = d.toLocaleString();
  if (!now) return <time dateTime={iso}>{iso.slice(0, 10)}</time>;
  const s = Math.round((now - d.getTime()) / 1000);
  const text =
    s < 45 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : s < 86400 * 30 ? `${Math.round(s / 86400)} d ago` : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  return (
    <time dateTime={iso} title={title}>
      {text}
    </time>
  );
}
