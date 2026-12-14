import { requireAdmin } from "@/lib/auth";
import Sidebar from "@/components/admin/Sidebar";

// Second line of defence after proxy.ts: no session, no dashboard. (Pages
// and server actions check again — layouts don't re-run on every navigation.)
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="adm-shell">
      <Sidebar />
      <main className="adm-main">
        <div className="adm-content">{children}</div>
      </main>
    </div>
  );
}
