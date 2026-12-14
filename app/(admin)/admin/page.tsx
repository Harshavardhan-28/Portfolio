import { redirect } from "next/navigation";
import { authConfigError, verifySession } from "@/lib/auth";
import LoginForm from "@/components/admin/LoginForm";

// /admin — sign in. Already signed in? Go straight to the dashboard.
export default async function AdminLoginPage() {
  if (await verifySession()) redirect("/dashboard");
  const configError = authConfigError();
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-16">
      <div className="adm-card flex w-full max-w-[400px] flex-col gap-6 p-8">
        <div className="flex flex-col gap-2">
          <span className="adm-label flex items-center gap-2">
            <span className="size-1.5 rounded-full" style={{ background: "var(--accent)" }} />
            Admin
          </span>
          <h1 className="m-0 text-[28px] font-semibold" style={{ letterSpacing: "-0.03em", lineHeight: 1.1 }}>
            Sign in to edit the site
          </h1>
          <p className="m-0" style={{ color: "var(--muted)" }}>
            Projects, hackathons, photos and media.
          </p>
        </div>
        <LoginForm configError={configError} />
      </div>
    </main>
  );
}
