"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  authConfigError,
  clearFailures,
  createSession,
  destroySession,
  lockedOutFor,
  passwordMatches,
  recordFailure,
} from "@/lib/auth";

export type LoginState = { error: string | null; limited?: boolean };

const FAILURE_DELAY_MS = 600;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** /admin form action. Never authenticates when auth is not configured. */
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const configError = authConfigError();
  if (configError) return { error: configError };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";

  const wait = lockedOutFor(ip);
  if (wait) {
    await sleep(FAILURE_DELAY_MS);
    return { error: `Too many failed attempts. Try again in ${wait} minute${wait === 1 ? "" : "s"}.`, limited: true };
  }

  const password = formData.get("password");
  if (typeof password !== "string" || !password || password.length > 1024 || !passwordMatches(password)) {
    recordFailure(ip);
    await sleep(FAILURE_DELAY_MS);
    return { error: "That password isn't right." };
  }

  clearFailures(ip);
  await createSession();
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/admin");
}
