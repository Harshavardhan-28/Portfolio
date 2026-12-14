import { requireAdmin } from "@/lib/auth";
import { projectCategories } from "@/lib/admin/queries";
import ProjectForm from "@/components/admin/ProjectForm";

export default async function NewProjectPage() {
  await requireAdmin();
  return <ProjectForm initial={null} categories={await projectCategories()} />;
}
