"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BlockEditor from "@/components/admin/BlockEditor";
import ChipInput from "@/components/admin/ChipInput";
import ImageField from "@/components/admin/ImageField";
import ImageListField from "@/components/admin/ImageListField";
import SaveBar from "@/components/admin/SaveBar";
import { Field, Group, PageHeader } from "@/components/admin/ui";
import { useEditForm, type LastEvent } from "@/components/admin/useEditForm";
import { DraftBanner, StateBadge } from "@/components/admin/Status";
import { discardProjectDraft, saveProject, setProjectVisibility } from "@/lib/admin/actions/projects";
import { slugify, type EditorMeta, type ProjectInput } from "@/lib/admin/types";

export const EMPTY_PROJECT: ProjectInput = {
  slug: "",
  title: "",
  tagline: "",
  category: "",
  tags: [],
  image: null,
  logo: null,
  logoFit: "",
  summary: "",
  description: [],
  gallery: [],
  architecture: [],
  githubUrl: "",
  liveUrl: "",
  youtubeUrl: "",
  whitepaperUrl: "",
};

const URLS = [
  { key: "githubUrl", label: "GitHub URL", help: "Shown as the primary “GitHub” button; cards also say “Open source” when this is set.", ph: "https://github.com/you/repo" },
  { key: "liveUrl", label: "Live demo URL", help: "Shown as a “Live demo” button.", ph: "https://…" },
  { key: "youtubeUrl", label: "YouTube URL", help: "Shown as a “Watch demo” button.", ph: "https://youtube.com/watch?v=…" },
  { key: "whitepaperUrl", label: "Whitepaper URL", help: "Shown as a “Whitepaper” button.", ph: "https://…" },
] as const;

export default function ProjectForm({
  initial,
  meta = null,
  categories,
  justSaved = null,
}: {
  initial: ProjectInput | null;
  meta?: EditorMeta | null;
  categories: string[];
  justSaved?: LastEvent | null;
}) {
  const router = useRouter();
  const isNew = initial === null;
  const originalSlug = meta?.liveSlug ?? null;
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [hiding, setHiding] = useState(false);
  const f = useEditForm(
    initial ?? EMPTY_PROJECT,
    meta,
    (v, intent) => saveProject(originalSlug, v, intent),
    (res) => {
      // New row, or a slug change that took effect: the editor moves to the row's URL.
      if (res.slug !== originalSlug) router.replace(`/dashboard/projects/${res.slug}?saved=${res.kind}`);
    },
    justSaved,
  );
  const live = f.meta?.state === "published";
  const hide = async () => {
    if (!originalSlug) return;
    setHiding(true);
    try {
      const r = await setProjectVisibility(originalSlug, false);
      if (r.ok) f.reset({ meta: r.meta, event: "hidden" });
      else f.setMessage(r.message);
    } finally {
      setHiding(false);
    }
  };
  const discardDraft = async () => {
    if (!originalSlug) return "Nothing to discard.";
    const r = await discardProjectDraft(originalSlug);
    if (!r.ok) return r.message;
    f.reset({ input: r.input, meta: r.meta, event: "discarded" });
    return null;
  };
  const { value: v, set, errors: e } = f;
  const uploadSlug = v.slug || originalSlug || "";

  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        f.submit("draft");
      }}
    >
      <PageHeader
        label="Projects"
        back={{ href: "/dashboard/projects", label: "All projects" }}
        title={isNew ? "New project" : v.title || "Untitled project"}
        badge={f.meta ? <StateBadge state={f.meta.state} hasDraft={f.meta.hasDraft} /> : <StateBadge state="draft" />}
        actions={
          live && (
            <a href={`/projects/${originalSlug}`} target="_blank" rel="noopener" className="adm-btn">
              <i className="ph ph-arrow-square-out" aria-hidden /> View on site
            </a>
          )
        }
      />
      {f.meta && <DraftBanner meta={f.meta} noun="project" busy={f.pending || hiding} onPublish={() => f.submit("publish")} onDiscard={discardDraft} />}

      <div className="flex flex-col gap-4">
        <Group id="basics" title="Basics" description="What the project is called and how it's filed.">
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
                      Renaming moves the page to <span className="mono">/projects/{v.slug || "…"}</span> when you publish; until then the old address keeps working, and afterwards it stops. Linked hackathons follow automatically.
                    </>
                  ) : (
                    <>
                      It will be published at <span className="mono">/projects/{v.slug || "…"}</span>. Linked hackathons follow automatically.
                    </>
                  )}
                </span>
              ) : (
                <>
                  The page address: <span className="mono">/projects/{v.slug || "…"}</span>. Lowercase letters, numbers and single hyphens.
                  {isNew && !slugTouched && " Suggested from the title."}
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
          <Field id="tagline" label="Tagline" optional error={e.tagline} help="One line under the title on the project page; cards use it when there's no summary.">
            {(c) => <input {...c} className="adm-input" value={v.tagline} maxLength={200} onChange={(ev) => set("tagline", ev.target.value)} />}
          </Field>
          <div className="grid gap-5 min-[700px]:grid-cols-2">
            <Field id="category" label="Category" optional error={e.category} help="The eyebrow above the title and the filter chip on /projects. Reuse an existing one to group projects.">
              {(c) => (
                <>
                  <input {...c} className="adm-input" list="category-suggestions" value={v.category} maxLength={60} onChange={(ev) => set("category", ev.target.value)} />
                  <datalist id="category-suggestions">
                    {categories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
            <Field id="tags" label="Tags" optional error={e.tags} help="The stack. Cards show the first three (+N for the rest); the project page shows all.">
              {(c) => <ChipInput control={c} value={v.tags} onChange={(t) => set("tags", t)} placeholder="e.g. PyTorch, then Enter" />}
            </Field>
          </div>
          <Field id="summary" label="Summary" optional error={e.summary} help="The teaser on project cards (clamped to two lines) and in the home page's Selected works.">
            {(c) => <textarea {...c} className="adm-input" rows={3} value={v.summary} maxLength={600} onChange={(ev) => set("summary", ev.target.value)} />}
          </Field>
        </Group>

        <Group id="images" title="Images" description="New uploads go to the media library under this project's slug.">
          <Field id="image" label="Cover image" optional error={e.image} help="The card image and the project page's hero. Leave empty until you have a real screenshot; cards fall back to a placeholder.">
            {(c) => <ImageField control={c} label="Cover image" value={v.image} onChange={(x) => set("image", x)} section="projects" slug={uploadSlug} />}
          </Field>
          <div className="grid gap-5 min-[700px]:grid-cols-[minmax(0,1fr)_220px]">
            <Field id="logo" label="Logo" optional error={e.logo} help="Small square mark next to the category on the project page's hero. Cropped to the centre, so the source needn't be square.">
              {(c) => <ImageField control={c} label="Logo" value={v.logo} onChange={(x) => set("logo", x)} section="projects" slug={uploadSlug} fit={v.logoFit === "cover" ? "cover" : "contain"} />}
            </Field>
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" aria-describedby="logofit-help">
              <legend className="mb-1.5 font-medium">Logo fit</legend>
              {(
                [
                  ["", "Contain (default)"],
                  ["cover", "Cover"],
                ] as const
              ).map(([val, label]) => (
                <label key={val} className="flex cursor-pointer items-center gap-2">
                  <input type="radio" name="logoFit" value={val} checked={(v.logoFit || "") === val || (val === "" && v.logoFit === "contain")} onChange={() => set("logoFit", val)} style={{ accentColor: "var(--accent)" }} />
                  {label}
                </label>
              ))}
              <p id="logofit-help" className="m-0 text-[13px]" style={{ color: "var(--muted)" }}>
                Contain shows the whole mark, letterboxed; safest with transparent edges. Cover crops to fill; better when the mark sits small on a big canvas.
              </p>
              {e.logoFit && <p className="adm-error m-0 text-[13px]">{e.logoFit}</p>}
            </fieldset>
          </div>
        </Group>

        <Group id="writeup" title="Write-up" description="The project page's body. The first block is the lead paragraph; headings are listed in “On this page”.">
          <Field id="description" label="Blocks" error={e.description}>
            {(c) => <BlockEditor control={c} name="description" value={v.description} onChange={(b) => set("description", b)} errors={e} />}
          </Field>
        </Group>

        <Group id="gallery" title="Gallery" description="UI screenshots in the project page's “Screens” section, in this order.">
          <Field id="gallery-add" label="Screens" optional error={e.gallery} help="Captions are optional; without one an image is labelled “<title> screen N”.">
            {(c) => (
              <ImageListField
                control={c}
                name="gallery"
                noun="screen"
                value={v.gallery}
                onChange={(g) => set("gallery", g)}
                section="projects"
                slug={uploadSlug}
                errors={e}
                captionPlaceholder={(i) => `${v.title || "Project"} screen ${i + 1}`}
              />
            )}
          </Field>
        </Group>

        <Group id="architecture" title="Architecture" description="System and agent diagrams. The first renders large; the rest sit in a smaller row below it.">
          <Field id="architecture-add" label="Diagrams" optional error={e.architecture} help="Without a caption a diagram is labelled “Architecture”.">
            {(c) => (
              <ImageListField
                control={c}
                name="architecture"
                noun="diagram"
                value={v.architecture}
                onChange={(g) => set("architecture", g)}
                section="projects"
                slug={uploadSlug}
                errors={e}
                captionPlaceholder={() => "Architecture"}
              />
            )}
          </Field>
        </Group>

        <Group id="links" title="Links" description="Buttons on the project page. Leave empty to hide one.">
          <div className="grid gap-5 min-[700px]:grid-cols-2">
            {URLS.map((u) => (
              <Field key={u.key} id={u.key} label={u.label} optional error={e[u.key]} help={u.help}>
                {(c) => <input {...c} type="url" inputMode="url" className="adm-input mono" placeholder={u.ph} value={v[u.key]} onChange={(ev) => set(u.key, ev.target.value)} />}
              </Field>
            ))}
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
