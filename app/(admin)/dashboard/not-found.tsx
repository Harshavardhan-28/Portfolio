import Link from "next/link";

export default function DashboardNotFound() {
  return (
    <div className="adm-card flex flex-col items-start gap-3 p-8">
      <span className="adm-label">Not found</span>
      <h1 className="m-0 text-2xl font-semibold" style={{ letterSpacing: "-0.02em" }}>
        Nothing here
      </h1>
      <p className="m-0" style={{ color: "var(--muted)" }}>
        It may have been renamed or deleted.
      </p>
      <Link href="/dashboard" className="adm-btn mt-2">
        Back to overview
      </Link>
    </div>
  );
}
