import { requireAdmin } from "@/lib/auth";
import { listPhotos } from "@/lib/admin/queries";
import PhotosManager from "@/components/admin/PhotosManager";

export default async function PhotosAdminPage() {
  await requireAdmin();
  return <PhotosManager photos={await listPhotos()} />;
}
