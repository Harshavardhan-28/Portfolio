import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listAchievements } from "@/lib/admin/queries";
import ContentList from "@/components/admin/ContentList";
import { EmptyState, PageHeader } from "@/components/admin/ui";

export default async function HackathonsAdminPage() {
  await requireAdmin();
  const rows = await listAchievements();
  const create = (
    <Link href="/dashboard/hackathons/new" className="adm-btn adm-btn-primary">
      <i className="ph ph-plus" aria-hidden /> New hackathon
    </Link>
  );
  return (
    <>
      <PageHeader
        label="Hackathons"
        title="Hackathons"
        description="In display order: /achievements and the home page list them like this; the first one is the large featured card on the home page."
        actions={create}
      />
      {rows.length ? (
        <ContentList kind="hackathons" rows={rows} />
      ) : (
        <EmptyState icon="ph-trophy" title="No hackathons yet" action={create}>
          /achievements is empty until you add one.
        </EmptyState>
      )}
    </>
  );
}
