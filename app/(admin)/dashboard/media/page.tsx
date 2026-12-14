import { requireAdmin } from "@/lib/auth";
import { listMedia, mediaUsage } from "@/lib/admin/queries";
import MediaManager from "@/components/admin/MediaManager";

export default async function MediaAdminPage() {
  await requireAdmin();
  const [items, usage] = await Promise.all([listMedia(), mediaUsage()]);
  return <MediaManager items={items} usage={Object.fromEntries(usage)} />;
}
