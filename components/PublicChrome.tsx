"use client";

import { usePathname } from "next/navigation";

/** True for the private admin routes (/admin, /dashboard/**). */
export const isAdminPath = (p: string | null) =>
  !!p && (p === "/admin" || p.startsWith("/admin/") || p === "/dashboard" || p.startsWith("/dashboard/"));

/**
 * Renders the public site chrome (floating header/menu/dock, analytics) on
 * every page except the private admin, which has its own shell. Used by
 * app/layout.tsx; a wrapper here keeps SiteHeader itself untouched.
 */
export default function PublicChrome({ children }: { children: React.ReactNode }) {
  return isAdminPath(usePathname()) ? null : <>{children}</>;
}
