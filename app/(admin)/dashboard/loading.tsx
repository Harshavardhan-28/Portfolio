export default function DashboardLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Loading…</span>
      <div className="h-4 w-28 rounded-full" style={{ background: "var(--surface2)" }} />
      <div className="h-9 w-64 rounded-xl" style={{ background: "var(--surface2)" }} />
      <div className="adm-card flex flex-col gap-3 p-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="h-12 w-16 rounded-xl" style={{ background: "var(--surface2)" }} />
            <div className="h-4 flex-1 rounded-full" style={{ background: "var(--surface2)", maxWidth: 320 - i * 40 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
