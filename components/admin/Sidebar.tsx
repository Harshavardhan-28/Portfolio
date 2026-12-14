"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/lib/admin/actions/auth";
import { toggleTheme, useIsDark } from "@/lib/hooks";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: "ph-squares-four", exact: true },
  { href: "/dashboard/projects", label: "Projects", icon: "ph-folder-simple" },
  { href: "/dashboard/hackathons", label: "Hackathons", icon: "ph-trophy" },
  { href: "/dashboard/photos", label: "Photos", icon: "ph-images" },
  { href: "/dashboard/media", label: "Media", icon: "ph-image-square" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const dark = useIsDark();
  return (
    <aside className="adm-side" aria-label="Dashboard">
      <div className="adm-brand">
        <span className="adm-label" style={{ letterSpacing: ".06em" }}>
          Harsh Khamkar
        </span>
        <span className="text-[17px] font-semibold" style={{ letterSpacing: "-0.01em" }}>
          Content admin
        </span>
      </div>
      <nav className="adm-nav">
        {NAV.map((n) => {
          const on = n.exact ? pathname === n.href : pathname === n.href || pathname.startsWith(n.href + "/");
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}>
              <i className={`${on ? "ph-fill" : "ph"} ${n.icon}`} aria-hidden />
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="adm-sep" />
      <div className="adm-nav">
        <a href="/" target="_blank" rel="noopener">
          <i className="ph ph-arrow-square-out" aria-hidden />
          View site
        </a>
        <button type="button" onClick={toggleTheme} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
          <i className={dark ? "ph ph-sun" : "ph ph-moon"} aria-hidden />
          {dark ? "Light theme" : "Dark theme"}
        </button>
        <form action={logout}>
          <button type="submit">
            <i className="ph ph-sign-out" aria-hidden />
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}
