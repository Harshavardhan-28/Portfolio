"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BlockEditor from "@/components/admin/BlockEditor";
import ChipInput from "@/components/admin/ChipInput";
import FocalPointPicker, { type CropPreview } from "@/components/admin/FocalPointPicker";
import ImageField from "@/components/admin/ImageField";
import ImageListField from "@/components/admin/ImageListField";
import SaveBar from "@/components/admin/SaveBar";
import { Field, Group, PageHeader } from "@/components/admin/ui";
import { useEditForm, type LastEvent } from "@/components/admin/useEditForm";
import { DraftBanner, StateBadge } from "@/components/admin/Status";
import { discardAchievementDraft, saveAchievement, setAchievementVisibility } from "@/lib/admin/actions/achievements";
import { slugify, type AchievementInput, type EditorMeta } from "@/lib/admin/types";

const EMPTY: AchievementInput = {
  slug: "",
  title: "",
  tag: "Hackathon",
  date: "",
  location: "",
  image: null,
  heroPosition: "",
  previewImage: null,
  previewPosition: "",
  gallery: [],
  summary: "",
  body: [],
  facts: { result: "", built: "", team: "", stack: [] },
  repoUrl: "",
  projectSlug: "",
  externalUrl: "",
};

// The crops the public site draws (components/CollectionDetail.tsx, CollectionList.tsx, Achievements.tsx).
const HERO_PREVIEWS: CropPreview[] = [
  { label: "Hackathon page hero, desktop (1152×560)", aspect: "1152 / 560", width: 300, inner: true },
  { label: "Hero, phone (342×320)", aspect: "342 / 320", width: 140, inner: true },
];
const PREVIEW_PREVIEWS: CropPreview[] = [
  { label: "Cards 4:3 (/achievements, home featured on desktop)", aspect: "4 / 3", width: 200 },
  { label: "4:5 (home featured on phones, list thumbs)", aspect: "4 / 5", width: 128 },
];

export default function HackathonForm({
  initial,
  meta = null,
  projects,
  justSaved = null,
}: {
  initial: AchievementInput | null;
  meta?: EditorMeta | null;
  projects: { slug: string; title: string; status: string }[];
  justSaved?: LastEvent | null;
}) {
  const router = useRouter();
  const isNew = initial === null;
  const originalSlug = meta?.liveSlug ?? null;
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [hiding, setHiding] = useState(false);
  const f = useEditForm(
    initial ?? EMPTY,
    meta,
    (v, intent) => saveAchievement(originalSlug, v, intent),
    (res) => {
      // New row, or a slug change that took effect: the editor moves to the row's URL.
      if (res.slug !== originalSlug) router.replace(`/dashboard/hackathons/${res.slug}?saved=${res.kind}`);
    },
    justSaved,
  );
  const live = f.meta?.state === "published";
  const hide = async () => {
    if (!originalSlug) return;
    setHiding(true);
    try {
      const r = await setAchievementVisibility(originalSlug, false);
      if (r.ok) f.reset({ meta: r.meta, event: "hidden" });
      else f.setMessage(r.message);
    } finally {
      setHiding(false);
    }
  };
  const discardDraft = async () => {
    if (!originalSlug) return "Nothing to discard.";
    const r = await discardAchievementDraft(originalSlug);
    if (!r.ok) return r.message;
    f.reset({ input: r.input, meta: r.meta, event: "discarded" });
    return null;
  };
  const { value: v, set, errors: e } = f;
  const uploadSlug = v.slug || originalSlug || "";
  const setFact = <K extends keyof AchievementInput["facts"]>(k: K, val: AchievementInput["facts"][K]) => set("facts", { ...v.facts, [k]: val });

  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        f.submit("draft");
      }}
    >
      <PageHeader
        label="Hackathons"
        back={{ href: "/dashboard/hackathons", label: "All hackathons" }}
        title={isNew ? "New hackathon" : v.title || "Untitled hackathon"}
        badge={f.meta ? <StateBadge state={f.meta.state} hasDraft={f.meta.hasDraft} /> : <StateBadge state="draft" />}
        actions={
          live && (
            <a href={`/achievements/${originalSlug}`} target="_blank" rel="noopener" className="adm-btn">
              <i className="ph ph-arrow-square-out" aria-hidden /> View on site
            </a>
          )
        }
      />
      {f.meta && <DraftBanner meta={f.meta} noun="hackathon" busy={f.pending || hiding} onPublish={() => f.submit("publish")} onDiscard={discardDraft} />}

      <div className="flex flex-col gap-4">
        <Group id="basics" title="Basics" description="The event, when and where.">
          <Field id="title" label="Title" error={e.title}>
            {(c) => (
              <input
                {...c}
                className="adm-input text-[16px] font-medium"
                value={v.title}
                maxLength={120}
                onChange={(ev) => {
                  set("title", ev.target.value);
                  if (!slugTouched) set("slug", slugify(ev.target.value));
                }}
              />
            )}
          </Field>
          <Field
            id="slug"
            label="Slug"
            error={e.slug}
            help={
              !isNew && v.slug !== originalSlug ? (
                <span style={{ color: "var(--fg)" }}>
                  {live ? (
                    <>
                      Renaming moves the page to <span className="mono">/achievements/{v.slug || "…"}</span> when you publish; until then the old address keeps working, and afterwards it stops.
                    </>
                  ) : (
                    <>
                      It will be published at <span className="mono">/achievements/{v.slug || "…"}</span>.
                    </>
                  )}
                </span>
              ) : (
                <>
                  The page address: <span className="mono">/achievements/{v.slug || "…"}</span>. Lowercase letters, numbers and single hyphens.
                </>
              )
            }
          >
            {(c) => (
              <input
                {...c}
                className="adm-input mono"
                value={v.slug}
                maxLength={60}
                spellCheck={false}
                autoCapitalize="off"
                onChange={(ev) => {
                  setSlugTouched(true);
                  set("slug", ev.target.value.toLowerCase());
                }}
              />
            )}
          </Field>
          <div className="grid gap-5 min-[700px]:grid-cols-3">
            <Field id="tag" label="Tag" optional error={e.tag} help="First part of the hero's “tag / date / location” line.">
              {(c) => <input {...c} className="adm-input" value={v.tag} maxLength={40} onChange={(ev) => set("tag", ev.target.value)} />}
            </Field>
            <Field id="date" label="Date" optional error={e.date} help="Display text, e.g. “July 2025”. Shown on cards and the hero.">
              {(c) => <input {...c} className="adm-input" value={v.date} maxLength={40} placeholder="July 2025" onChange={(ev) => set("date", ev.target.value)} />}
            </Field>
            <Field id="location" label="Location" optional error={e.location} help="City or venue, e.g. “Bengaluru”. Appended to the hero line.">
              {(c) => <input {...c} className="adm-input" value={v.location} maxLength={80} onChange={(ev) => set("location", ev.target.value)} />}
            </Field>
          </div>
          <Field id="summary" label="Summary" optional error={e.summary} help="The one-line teaser on cards; also the tagline under the title on the hackathon page.">
            {(c) => <textarea {...c} className="adm-input" rows={2} value={v.summary} maxLength={400} onChange={(ev) => set("summary", ev.target.value)} />}
          </Field>
        </Group>

        <Group id="hero" title="Hero image" description="The wide banner at the top of the hackathon page. Required.">
          <Field id="image" label="Hero image" error={e.image} help="Required to publish; a draft can be saved without it.">
            {(c) => <ImageField control={c} label="Hero image" value={v.image} onChange={(x) => set("image", x)} section="hackathon" slug={uploadSlug} removable={false} />}
          </Field>
          <Field
            id="heroPosition"
            label="Hero focal point"
            optional
            error={e.heroPosition}
            help="The banner is a wide strip, so where the subject sits decides what survives the crop. Put the point on faces. Empty = centre."
          >
            {(c) => <FocalPointPicker control={c} src={v.image} value={v.heroPosition} onChange={(p) => set("heroPosition", p)} fallback="center" previews={HERO_PREVIEWS} />}
          </Field>
        </Group>

        <Group id="preview" title="Card preview" description="The thumbnail on the home page and the /achievements grid.">
          <Field id="previewImage" label="Preview image" optional error={e.previewImage} help="Falls back to the hero image when empty.">
            {(c) => <ImageField control={c} label="Preview image" value={v.previewImage} onChange={(x) => set("previewImage", x)} section="hackathon" slug={uploadSlug} />}
          </Field>
          <Field
            id="previewPosition"
            label="Preview focal point"
            optional
            error={e.previewPosition}
            help="Cards crop to 4:3 and 4:5, so a portrait photo loses a lot; keep heads in frame. Empty = the hero focal point."
          >
            {(c) => (
              <FocalPointPicker
                control={c}
                src={v.previewImage ?? v.image}
                value={v.previewPosition}
                onChange={(p) => set("previewPosition", p)}
                fallback={v.heroPosition.trim() || "center"}
                previews={PREVIEW_PREVIEWS}
              />
            )}
          </Field>
        </Group>

        <Group id="writeup" title="Write-up" description="The story. The first block is the lead paragraph; each heading is listed in “On this page”.">
          <Field id="body" label="Blocks" error={e.body}>
            {(c) => <BlockEditor control={c} name="body" value={v.body} onChange={(b) => set("body", b)} errors={e} />}
          </Field>
        </Group>

        <Group id="gallery" title="Gallery" description="Extra photos on the hackathon page, in this order. The hero image is skipped if it's also listed here.">
          <Field id="gallery-add" label="Photos" optional error={e.gallery} help="Captions are optional; without one a photo is labelled “<title> photo N”.">
            {(c) => (
              <ImageListField
                control={c}
                name="gallery"
                noun="photo"
                value={v.gallery}
                onChange={(g) => set("gallery", g)}
                section="hackathon"
                slug={uploadSlug}
                errors={e}
                captionPlaceholder={(i) => `${v.title || "Hackathon"} photo ${i + 1}`}
              />
            )}
          </Field>
        </Group>

        <Group id="facts" title="Facts" description="The fact rail beside the write-up. Set only what you know.">
          <div className="grid gap-5 min-[700px]:grid-cols-2">
            <Field id="facts.result" label="Result" optional error={e["facts.result"]} help="E.g. “Winner, ₹3,00,000”. Setting it shows the Winner badge; empty reads “Participant”.">
              {(c) => <input {...c} className="adm-input" value={v.facts.result} maxLength={120} onChange={(ev) => setFact("result", ev.target.value)} />}
            </Field>
            <Field id="facts.built" label="Built" optional error={e["facts.built"]} help="What you built, in a few words.">
              {(c) => <input {...c} className="adm-input" value={v.facts.built} maxLength={160} onChange={(ev) => setFact("built", ev.target.value)} />}
            </Field>
            <Field id="facts.team" label="Team" optional error={e["facts.team"]} help="Saved, but not shown on the public page yet.">
              {(c) => <input {...c} className="adm-input" value={v.facts.team} maxLength={160} onChange={(ev) => setFact("team", ev.target.value)} />}
            </Field>
            <Field id="facts.stack" label="Stack" optional error={e["facts.stack"]} help="Saved, but not shown on the public page yet.">
              {(c) => <ChipInput control={c} value={v.facts.stack} onChange={(s) => setFact("stack", s)} />}
            </Field>
          </div>
        </Group>

        <Group id="links" title="Links" description="Buttons under the fact rail.">
          <Field id="projectSlug" label="Linked project" optional error={e.projectSlug} help="Shows a “View <project>” button linking to its page (only while that project is published). Follows the project if its slug is renamed.">
            {(c) => (
              <select {...c} className="adm-input" value={v.projectSlug} onChange={(ev) => set("projectSlug", ev.target.value)}>
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title} ({p.slug}){p.status !== "published" ? " · hidden" : ""}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div className="grid gap-5 min-[700px]:grid-cols-2">
            <Field id="externalUrl" label="External URL" optional error={e.externalUrl} help="Shown as an “Event page” button.">
              {(c) => <input {...c} type="url" inputMode="url" className="adm-input mono" placeholder="https://…" value={v.externalUrl} onChange={(ev) => set("externalUrl", ev.target.value)} />}
            </Field>
            <Field id="repoUrl" label="Repo URL" optional error={e.repoUrl} help="Saved, but not shown on the public page yet.">
              {(c) => <input {...c} type="url" inputMode="url" className="adm-input mono" placeholder="https://github.com/…" value={v.repoUrl} onChange={(ev) => set("repoUrl", ev.target.value)} />}
            </Field>
          </div>
        </Group>
      </div>

      <SaveBar
        isNew={isNew}
        meta={f.meta}
        dirty={f.dirty}
        pending={f.pending}
        pendingIntent={f.pendingIntent}
        errors={e}
        message={f.message}
        last={f.last}
        onDiscardLocal={f.discard}
        onSave={f.submit}
        onHide={hide}
        hiding={hiding}
      />
    </form>
  );
}
