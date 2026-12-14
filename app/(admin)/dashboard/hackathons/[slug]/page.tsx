import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { editorData } from "@/lib/admin/content";
import { achievementSpec } from "@/lib/admin/entities";
import { projectOptions } from "@/lib/admin/queries";
import HackathonForm from "@/components/admin/HackathonForm";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string }> };

export default async function EditHackathonPage({ params, searchParams }: Props) {
  await requireAdmin();
  const [{ slug }, { saved }] = await Promise.all([params, searchParams]);
  const [data, projects] = await Promise.all([editorData(achievementSpec, slug), projectOptions()]);
  if (!data) notFound();
  return (
    <HackathonForm
      key={slug}
      initial={data.input}
      meta={data.meta}
      projects={projects}
      justSaved={saved === "draft" || saved === "publish" ? { at: new Date().toISOString(), kind: saved } : null}
    />
  );
}
