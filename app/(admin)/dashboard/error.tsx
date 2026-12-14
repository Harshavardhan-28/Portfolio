"use client";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="adm-card flex flex-col items-start gap-3 p-8">
      <span className="adm-label adm-error">Something went wrong</span>
      <h1 className="m-0 text-2xl font-semibold" style={{ letterSpacing: "-0.02em" }}>
        This screen couldn&apos;t load
      </h1>
      <p className="m-0 max-w-[60ch]" style={{ color: "var(--muted)" }}>
        Nothing was changed. This is usually a database or storage hiccup; try again. If it keeps happening, check the
        server logs{error.digest ? ` for error ${error.digest}` : ""}.
      </p>
      <button type="button" onClick={reset} className="adm-btn adm-btn-primary mt-2">
        Try again
      </button>
    </div>
  );
}
