import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { editorData } from "@/lib/admin/content";
import { projectSpec } from "@/lib/admin/entities";
import { projectCategories } from "@/lib/admin/queries";
import ProjectForm from "@/components/admin/ProjectForm";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string }> };

export default async function EditProjectPage({ params, searchParams }: Props) {
  await requireAdmin();
  const [{ slug }, { saved }] = await Promise.all([params, searchParams]);
  const [data, categories] = await Promise.all([editorData(projectSpec, slug), projectCategories()]);
  if (!data) notFound();
  return (
    <ProjectForm
      key={slug}
      initial={data.input}
      meta={data.meta}
      categories={categories}
      justSaved={saved === "draft" || saved === "publish" ? { at: new Date().toISOString(), kind: saved } : null}
    />
  );
}
