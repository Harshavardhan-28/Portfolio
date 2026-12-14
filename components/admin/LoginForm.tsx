"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/lib/admin/actions/auth";

export default function LoginForm({ configError }: { configError: string | null }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: configError });
  const disabled = pending || Boolean(configError);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          disabled={Boolean(configError)}
          aria-invalid={state.error && !configError ? true : undefined}
          aria-describedby={state.error ? "login-error" : undefined}
          className="adm-input"
        />
      </div>
      {state.error && (
        <p id="login-error" role="alert" className="adm-error m-0 flex items-start gap-2 text-[13px]">
          <i className={state.limited ? "ph ph-hourglass" : "ph ph-warning-circle"} style={{ fontSize: 16, marginTop: 2 }} />
          {state.error}
        </p>
      )}
      <button type="submit" disabled={disabled} className="adm-btn adm-btn-primary h-11">
        {pending ? (
          <>
            <i className="ph ph-circle-notch adm-spin" aria-hidden /> Checking…
          </>
        ) : (
          "Sign in"
        )}
      </button>
    </form>
  );
}
