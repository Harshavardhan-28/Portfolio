import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listProjects } from "@/lib/admin/queries";
import ContentList from "@/components/admin/ContentList";
import { EmptyState, PageHeader } from "@/components/admin/ui";

export default async function ProjectsAdminPage() {
  await requireAdmin();
  const rows = await listProjects();
  const create = (
    <Link href="/dashboard/projects/new" className="adm-btn adm-btn-primary">
      <i className="ph ph-plus" aria-hidden /> New project
    </Link>
  );
  return (
    <>
      <PageHeader
        label="Projects"
        title="Projects"
        description="In display order: /projects lists them like this, and the first three are the home page's Selected works."
        actions={create}
      />
      {rows.length ? (
        <ContentList kind="projects" rows={rows} />
      ) : (
        <EmptyState icon="ph-folder-simple" title="No projects yet" action={create}>
          /projects is empty until you add one.
        </EmptyState>
      )}
    </>
  );
}
