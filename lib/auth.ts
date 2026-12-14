import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_TTL_MS, sessionSecret, signSessionToken, verifySessionToken } from "@/lib/session-token";

// Single-admin auth for /admin and /dashboard. There is no user table: the
// password is ADMIN_PASSWORD and sessions are HMAC-signed cookies (see
// lib/session-token.ts). Checks happen in three places: proxy.ts (redirect),
// the dashboard layout/pages (requireAdmin) and every admin server action
// (requireAdmin / isAdmin) — never rely on the proxy alone.

/** Why login cannot work right now, or null when auth is configured. Fails closed. */
export function authConfigError(): string | null {
  const missing = [
    !process.env.ADMIN_PASSWORD && "ADMIN_PASSWORD",
    !sessionSecret() && "SESSION_SECRET (at least 32 characters)",
  ].filter(Boolean);
  return missing.length ? `Sign-in is disabled: ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not set on the server.` : null;
}

/** Constant-time password check over equal-length SHA-256 digests. False when not configured. */
export function passwordMatches(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

/** Issues a fresh 7-day session cookie. */
export async function createSession() {
  const { token } = await signSessionToken();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

/** True when the request carries a valid session cookie. */
export async function verifySession(): Promise<boolean> {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Redirects to /admin unless signed in. Call at the top of every admin page and server action. */
export async function requireAdmin(): Promise<void> {
  if (!(await verifySession())) redirect("/admin");
}

export async function destroySession() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/" });
}

// --- login attempt limiter ----------------------------------------------------
// Best-effort: state lives in this process's memory, so on serverless each
// instance counts separately and a cold start resets it.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; first: number }>();

/** Minutes until `ip` may try again, or 0 when it is not limited. */
export function lockedOutFor(ip: string, now = Date.now()): number {
  const f = failures.get(ip);
  if (!f) return 0;
  if (now - f.first > WINDOW_MS) {
    failures.delete(ip);
    return 0;
  }
  return f.count >= MAX_FAILURES ? Math.max(1, Math.ceil((f.first + WINDOW_MS - now) / 60_000)) : 0;
}

export function recordFailure(ip: string, now = Date.now()) {
  const f = failures.get(ip);
  if (!f || now - f.first > WINDOW_MS) failures.set(ip, { count: 1, first: now });
  else f.count++;
  // Keep the map bounded if someone sprays from many addresses.
  if (failures.size > 5000) failures.delete(failures.keys().next().value!);
}

export const clearFailures = (ip: string) => failures.delete(ip);
