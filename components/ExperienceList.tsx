import type { CSSProperties } from "react";
import { experience, type Experience as Role } from "@/lib/experience";
import Reveal from "@/components/Reveal";
import WorkDiagram from "@/components/WorkDiagram";
import { Duration, TagPills } from "@/components/Experience";

const TITLE = "Experience";

/**
 * One role. At lg the text and the picture sit side by side, swapping sides on
 * every other role; below lg the order is header, picture, then the detail.
 * A role without a `visual` is a single text column.
 */
function RoleArticle({ job, flip }: { job: Role; flip: boolean }) {
  const pic = !!job.visual;
  // Grid placement at lg: text in one column (header row 1, detail row 2), the
  // picture spanning both rows of the other.
  const textCol = pic ? (flip ? "lg:col-start-2" : "lg:col-start-1") : "";
  const picCol = flip ? "lg:col-start-1" : "lg:col-start-2";

  return (
    <Reveal
      as="article"
      id={job.slug}
      className={`grid scroll-mt-24 grid-cols-1 gap-8 rounded-3xl border p-6 lg:gap-x-8 lg:p-8 xl:gap-x-10 xl:p-10 ${
        !pic
          ? "max-w-[760px]"
          : // The picture column never drops under 484px: below 480px the kit
            // redraws the diagram as small tiles, which reads poorly in a tall panel.
            flip
            ? "lg:grid-cols-[minmax(484px,1fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]"
            : "lg:grid-cols-[minmax(0,1fr)_minmax(484px,1fr)] lg:grid-rows-[auto_1fr]"
      }`}
      style={{ background: "var(--surface)", borderColor: "var(--line)" }}
    >
      <header className={`flex flex-col gap-3 ${textCol} lg:row-start-1`}>
        <span
          className="mono flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium"
          style={{ color: "var(--muted)" }}
        >
          <Duration job={job} />
          <span>· {job.type}</span>
        </span>
        <h2
          className="m-0 text-4xl font-semibold"
          style={{ lineHeight: "40px", letterSpacing: "-0.03em", color: "var(--fg)", textWrap: "balance" }}
        >
          {job.role}
        </h2>
        <span className="text-lg font-medium" style={{ lineHeight: "28px", color: "var(--accentText)" }}>
          {job.org}
        </span>
        <p
          className="m-0 mt-2 max-w-[52ch] text-lg"
          style={{ lineHeight: "28px", color: "var(--body)", textWrap: "pretty" }}
        >
          {job.summary}
        </p>
      </header>

      {job.visual && (
        <div className={`flex flex-col gap-6 lg:justify-center ${picCol} lg:row-span-2 lg:row-start-1`}>
          <div
            className="flex flex-col justify-center overflow-hidden rounded-2xl border py-6"
            style={{ background: "var(--bg)", borderColor: "var(--line)" }}
          >
            {/* The diagram is laid out in a 360px band: a taller box would make the
                kit stack it vertically. The panel hugs it and centres in the column. */}
            <WorkDiagram spec={job.visual} className="w-full" style={{ "--p-h": "360px" } as CSSProperties} />
          </div>
          {job.highlights && job.highlights.length > 0 && (
            <div className="grid grid-cols-2">
              {job.highlights.slice(0, 2).map((h, i) => (
                <p
                  key={h.label}
                  className={`m-0 flex flex-col gap-1 ${i ? "border-l pl-6" : "pr-6"}`}
                  style={{ borderColor: "var(--line)" }}
                >
                  <span className="text-4xl font-semibold" style={{ lineHeight: "40px", letterSpacing: "-0.03em", color: "var(--fg)" }}>
                    {h.value}
                  </span>
                  <span className="text-sm" style={{ lineHeight: "20px", color: "var(--muted)" }}>
                    {h.label}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={`flex flex-col gap-8 ${textCol} lg:row-start-2`}>
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
          {job.bullets.map((b) => (
            <li key={b} className="flex gap-3 text-base" style={{ lineHeight: "26px", color: "var(--body)", textWrap: "pretty" }}>
              <span
                aria-hidden="true"
                className="mt-3 h-[1.5px] w-3 flex-none"
                style={{ background: "var(--accentText)" }}
              />
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <TagPills tags={job.tags} />
      </div>
    </Reveal>
  );
}

export default function ExperienceList() {
  const count = String(experience.length).padStart(2, "0");

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-12 px-6 pb-24 pt-32">
      <div className="flex flex-col gap-4">
        <span
          className="mono flex items-center gap-2 text-xs font-medium uppercase"
          style={{ letterSpacing: ".12em", color: "var(--accentText)" }}
        >
          <span className="pulse-dot size-2 rounded-full" style={{ background: "var(--accent)" }} />
          Index / {count} {experience.length === 1 ? "role" : "roles"}
        </span>
        <h1
          aria-label={TITLE}
          className="m-0 flex flex-wrap font-semibold"
          style={{
            fontSize: "clamp(48px,11vw,128px)",
            lineHeight: 0.95,
            letterSpacing: "-0.05em",
          }}
        >
          <span aria-hidden="true" className="inline-flex overflow-hidden pb-[0.08em]">
            {[...TITLE].map((c, i) => (
              <span
                key={i}
                className="inline-block"
                style={{
                  color: "var(--accentText)",
                  animation: `hkrise 1000ms var(--ease) ${80 + i * 35}ms both`,
                }}
              >
                {c}
              </span>
            ))}
          </span>
        </h1>
        <Reveal
          as="p"
          delay={200}
          className="m-0 max-w-[560px] text-lg"
          style={{ lineHeight: "28px", color: "var(--muted)", textWrap: "pretty" }}
        >
          Where I have worked, what I built there and what it changed. Newest first.
        </Reveal>
      </div>

      <div className="flex flex-col gap-6">
        {experience.map((job, i) => (
          <RoleArticle key={job.slug} job={job} flip={i % 2 === 1} />
        ))}
      </div>

      <Reveal className="flex flex-wrap items-center justify-between gap-4">
        <span className="text-base" style={{ color: "var(--muted)" }}>
          Want the one page version?
        </span>
        <a
          href="/Harshavardhan_Khamkar_Resume.pdf"
          download
          className="press flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          Download resume
          <i aria-hidden="true" className="ph ph-download-simple" style={{ fontSize: 16 }} />
        </a>
      </Reveal>
    </main>
  );
}
