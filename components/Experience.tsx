/* eslint-disable @next/next/no-img-element */
"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { experience, type Experience as Role, type ExperienceTag } from "@/lib/experience";
import { useIsDark } from "@/lib/hooks";
import Reveal from "@/components/Reveal";
import SectionHeading from "@/components/SectionHeading";
import WorkDiagram from "@/components/WorkDiagram";

/* ── Shared pieces (also used by components/ExperienceList.tsx) ─────────── */

export function PresentPill() {
  return (
    <span
      className="inline-flex flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ background: "var(--accentSoft)", color: "var(--accentText)" }}
    >
      <span aria-hidden="true" className="pulse-dot size-1.5 rounded-full" style={{ background: "var(--accent)" }} />
      Present
    </span>
  );
}

/** "June 2026 – Present" on a current role becomes "June 2026 –" plus a pill. */
export function Duration({ job, sep = "" }: { job: Role; sep?: string }) {
  const ongoing = job.current && /Present\s*$/.test(job.date);
  if (!ongoing) return <span className="whitespace-nowrap">{job.date}</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="whitespace-nowrap">
        {job.date.replace(/\s*Present\s*$/, "")}
        {sep}
      </span>
      <PresentPill />
    </span>
  );
}

/** Stack pills in the TechStack style; a Simple Icons logo when the tag has one. */
export function TagPills({ tags, small = false }: { tags: ExperienceTag[]; small?: boolean }) {
  const dark = useIsDark();
  // Simple Icons tint: pale on dark surfaces, near-black on light ones (as TechStack).
  const ink = dark ? "e6e6e6" : "1c1c1c";
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {tags.map((t) => (
        <li
          key={t.label}
          className={`flex items-center gap-2 rounded-full font-medium ${small ? "h-7 px-2.5 text-xs" : "h-9 px-3 text-sm"}`}
          style={{ background: "var(--surface2)", color: "var(--fg)" }}
        >
          {t.logo && (
            <img
              src={`https://cdn.simpleicons.org/${t.logo}/${ink}`}
              alt=""
              width={16}
              height={16}
              loading="lazy"
              decoding="async"
              className={small ? "block size-3.5" : "block size-4"}
            />
          )}
          {t.label}
        </li>
      ))}
    </ul>
  );
}

/* ── Home section ──────────────────────────────────────────────────────── */

const CARD = "work-card card relative overflow-hidden rounded-3xl border";
// Border colour lives in .work-card (globals.css) so hover can change it.
const CARD_STYLE: CSSProperties = { background: "var(--surface)" };
const href = (r: Role) => `/experience#${r.slug}`;

function Arrow() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute right-3 top-3 z-[6] flex size-9 items-center justify-center rounded-full"
      style={{ background: "var(--surface2)", color: "var(--fg)" }}
    >
      <i className="work-arrow ph ph-arrow-up-right" style={{ fontSize: 16 }} />
    </span>
  );
}

/** The current role: the diagram fills the card, a glass panel holds the facts. */
function FeaturedCard({ job }: { job: Role }) {
  const lead = job.highlights?.[0];
  return (
    <Reveal
      className={`${CARD} flex flex-col min-[700px]:min-h-[520px]`}
      style={CARD_STYLE}
    >
      {job.visual ? (
        <WorkDiagram spec={job.visual} className="mt-6 flex-1" style={{ "--p-h": "300px" } as CSSProperties} />
      ) : (
        <div className="flex-1" />
      )}
      <div
        className="mx-2 mb-2 flex flex-col gap-2 rounded-2xl p-4"
        style={{
          background: "var(--glass)",
          boxShadow: "inset 0 0 0 1px var(--line)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}
      >
        <div
          className="mono flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-medium"
          style={{ color: "var(--muted)" }}
        >
          <Duration job={job} sep=" /" />
          <span>{job.type}</span>
        </div>
        <h3 className="m-0 text-2xl font-semibold" style={{ lineHeight: "32px", letterSpacing: "-0.02em", color: "var(--fg)" }}>
          <Link href={href(job)} className="work-link">
            {job.role}
          </Link>
        </h3>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-sm font-medium" style={{ color: "var(--accentText)" }}>
            {job.org}
          </span>
          {lead && (
            <span className="text-sm" style={{ color: "var(--muted)" }}>
              {lead.value} {lead.label}
            </span>
          )}
        </div>
      </div>
      <Arrow />
    </Reveal>
  );
}

/** The only other role: fills the right column, picture on top, text below.
 *  Its diagram is held (it plays on hover) so only the featured card loops. */
function SideCard({ job }: { job: Role }) {
  return (
    <Reveal className={`${CARD} flex flex-col`} style={CARD_STYLE}>
      {job.visual && (
        <WorkDiagram spec={job.visual} still className="mt-6 flex-1" style={{ "--p-h": "240px" } as CSSProperties} />
      )}
      <div className={`flex flex-col gap-1 px-5 pb-5 ${job.visual ? "pt-1" : "flex-1 justify-end pt-16"}`}>
        <span className="mono text-xs font-medium" style={{ color: "var(--muted)" }}>
          <Duration job={job} sep=" /" />
        </span>
        <h3 className="m-0 mt-1 text-xl font-semibold" style={{ lineHeight: "28px", letterSpacing: "-0.01em", color: "var(--fg)" }}>
          <Link href={href(job)} className="work-link">
            {job.role}
          </Link>
        </h3>
        <span className="text-sm font-medium" style={{ color: "var(--muted)" }}>
          {job.org}
        </span>
        <p
          className="m-0 mt-2 line-clamp-2 text-sm"
          style={{ lineHeight: "22px", color: "var(--body)", textWrap: "pretty" }}
        >
          {job.summary}
        </p>
      </div>
      <Arrow />
    </Reveal>
  );
}

/** Two or more other roles: compact cards, like the hackathon side cards, with
 *  the diagram as the picture on the left. Where the card is too narrow for a
 *  legible diagram (under 1100px) it gives way to the first stack pills. */
function CompactCard({ job }: { job: Role }) {
  const pic = !!job.visual;
  return (
    <Reveal className={`${CARD} flex flex-1 items-stretch`} style={CARD_STYLE}>
      {job.visual && (
        <div
          className="m-2 mr-0 hidden w-[46%] flex-none overflow-hidden rounded-2xl border min-[1100px]:flex min-[1100px]:flex-col min-[1100px]:justify-center"
          style={{ background: "var(--bg)", borderColor: "var(--line)" }}
        >
          <WorkDiagram spec={job.visual} still className="w-full" style={{ "--p-h": "220px" } as CSSProperties} />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-5 pr-14">
        <span className="mono text-xs font-medium" style={{ color: "var(--muted)" }}>
          <Duration job={job} sep=" /" />
        </span>
        <h3 className="m-0 text-lg font-semibold" style={{ lineHeight: "28px", letterSpacing: "-0.01em", color: "var(--fg)" }}>
          <Link href={href(job)} className="work-link">
            {job.role}
          </Link>
        </h3>
        <span className="text-sm font-medium" style={{ color: "var(--muted)" }}>
          {job.org}
        </span>
        <div className={`mt-3 ${pic ? "min-[1100px]:hidden" : ""}`}>
          <TagPills tags={job.tags.slice(0, 3)} small />
        </div>
      </div>
      <Arrow />
    </Reveal>
  );
}

export default function Experience() {
  const featured = experience.find((e) => e.current) ?? experience[0];
  const rest = experience.filter((e) => e !== featured);
  if (!featured) return null;

  return (
    <section data-sec="experience" className="flex flex-col gap-8 px-6 py-16 md:mx-auto md:max-w-[1200px]">
      <SectionHeading
        num="05"
        eyebrow="Experience"
        title="Work experience"
        href="/experience"
        hrefLabel="All experience"
      />
      <div
        className={`grid grid-cols-1 items-stretch gap-4 ${
          rest.length ? "min-[700px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : ""
        }`}
      >
        <FeaturedCard job={featured} />
        {rest.length === 1 && <SideCard job={rest[0]} />}
        {rest.length > 1 && (
          <div className="flex flex-col gap-4">
            {rest.map((job) => (
              <CompactCard key={job.slug} job={job} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
