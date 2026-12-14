import type { Metadata } from "next";
import "./admin.css";

// Shared shell for the private admin: /admin (sign in) and /dashboard/**.
// Never indexed; the public SiteHeader and analytics are skipped on these
// paths by components/PublicChrome.tsx (see app/layout.tsx).

export const metadata: Metadata = {
  title: "Admin · Harshavardhan Khamkar",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
