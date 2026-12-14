import { requireAdmin } from "@/lib/auth";
import { projectOptions } from "@/lib/admin/queries";
import HackathonForm from "@/components/admin/HackathonForm";

export default async function NewHackathonPage() {
  await requireAdmin();
  return <HackathonForm initial={null} projects={await projectOptions()} />;
}
