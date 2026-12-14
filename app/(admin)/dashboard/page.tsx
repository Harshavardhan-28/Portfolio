import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { overview } from "@/lib/admin/queries";
import { PageHeader, RelativeTime } from "@/components/admin/ui";
import { formatBytes } from "@/lib/admin/format";

export default async function DashboardOverview() {
  await requireAdmin();
  const { counts, recent } = await overview();
  // "2 hidden · 1 draft · 1 with changes": only the parts that aren't zero.
  const offSite = (hidden: number, draft: number, pending: number) =>
    [hidden && `${hidden} hidden`, draft && `${draft} draft${draft > 1 ? "s" : ""}`, pending && `${pending} with unpublished changes`]
      .filter(Boolean)
      .join(" · ") || "all published";
  const tiles = [
    {
      label: "Projects",
      value: counts.projects,
      href: "/dashboard/projects",
      icon: "ph-folder-simple",
      sub: offSite(counts.projects_hidden, counts.projects_draft, counts.projects_pending),
    },
    {
      label: "Hackathons",
      value: counts.achievements,
      href: "/dashboard/hackathons",
      icon: "ph-trophy",
      sub: offSite(counts.achievements_hidden, counts.achievements_draft, counts.achievements_pending),
    },
    { label: "Photos", value: counts.photos, href: "/dashboard/photos", icon: "ph-images" },
    { label: "Media", value: counts.media, href: "/dashboard/media", icon: "ph-image-square", note: formatBytes(counts.bytes) },
  ];
  return (
    <>
      <PageHeader
        label="Overview"
        title="Content"
        description="Publishing puts changes live right away (every page is regenerated). Drafts and hidden items stay private until you publish them."
        actions={
          <>
            <Link href="/dashboard/hackathons/new" className="adm-btn">
              <i className="ph ph-plus" aria-hidden /> New hackathon
            </Link>
            <Link href="/dashboard/projects/new" className="adm-btn adm-btn-primary">
              <i className="ph ph-plus" aria-hidden /> New project
            </Link>
          </>
        }
      />
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 min-[1000px]:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={t.href} className="adm-card flex flex-col gap-3 p-5 transition-colors hover:border-[var(--accentLine)]">
              <span className="adm-label flex items-center gap-2">
                <i className={`ph ${t.icon}`} style={{ fontSize: 15 }} aria-hidden /> {t.label}
              </span>
              <span className="flex items-baseline gap-2">
                <span className="text-[36px] font-semibold leading-none" style={{ letterSpacing: "-0.04em" }}>
                  {t.value}
                </span>
                {t.note && (
                  <span className="mono text-[12px]" style={{ color: "var(--muted)" }}>
                    {t.note}
                  </span>
                )}
              </span>
              {"sub" in t && t.sub && (
                <span className="mono text-[12px]" style={{ color: t.sub === "all published" ? "var(--muted)" : "var(--fg)" }}>
                  {t.sub}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="recent-title" className="mt-8">
        <h2 id="recent-title" className="adm-label mb-3">
          Recently updated
        </h2>
        {recent.length === 0 ? (
          <p className="adm-card m-0 p-6" style={{ color: "var(--muted)" }}>
            Nothing yet.
          </p>
        ) : (
          <ul className="adm-card m-0 flex list-none flex-col p-2">
            {recent.map((r, i) => (
              <li key={`${r.kind}-${r.href}-${i}`} style={{ borderTop: i ? "1px solid var(--line)" : undefined }}>
                <Link href={r.href} className="flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-[var(--surface2)]">
                  <span className="mono w-[86px] shrink-0 text-[11px] uppercase" style={{ color: "var(--muted)", letterSpacing: ".08em" }}>
                    {r.kind}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                  <span className="mono shrink-0 text-[12px]" style={{ color: "var(--muted)" }}>
                    <RelativeTime iso={r.updatedAt} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="links-title" className="mt-8">
        <h2 id="links-title" className="adm-label mb-3">
          Quick links
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/media" className="adm-btn">
            <i className="ph ph-upload-simple" aria-hidden /> Upload media
          </Link>
          <Link href="/dashboard/photos" className="adm-btn">
            <i className="ph ph-images" aria-hidden /> Social gallery
          </Link>
          <a href="/projects" target="_blank" rel="noopener" className="adm-btn">
            <i className="ph ph-arrow-square-out" aria-hidden /> /projects
          </a>
          <a href="/achievements" target="_blank" rel="noopener" className="adm-btn">
            <i className="ph ph-arrow-square-out" aria-hidden /> /achievements
          </a>
        </div>
      </section>
    </>
  );
}
