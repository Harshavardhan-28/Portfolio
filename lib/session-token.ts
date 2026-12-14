// Signed admin session tokens. Uses only Web Crypto (globalThis.crypto.subtle),
// so the same code verifies the cookie in proxy.ts and in server code.
// Do not import this from client components: it reads SESSION_SECRET.
//
// Token: "v1.<expiresAtMs>.<nonce>.<base64url HMAC-SHA256 of 'v1.<expiresAtMs>.<nonce>'>"

export const SESSION_COOKIE = "hk_admin";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A secret shorter than this is treated as missing (login fails closed). */
const MIN_SECRET_LENGTH = 32;

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** The configured secret, or null when it is missing/too short. */
export function sessionSecret(): string | null {
  const s = process.env.SESSION_SECRET;
  return s && s.length >= MIN_SECRET_LENGTH ? s : null;
}

const hmacKey = (secret: string) =>
  crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

/** A new token valid for SESSION_TTL_MS. Throws if SESSION_SECRET is not configured. */
export async function signSessionToken(now = Date.now()): Promise<{ token: string; expiresAt: number }> {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET is not configured");
  const expiresAt = now + SESSION_TTL_MS;
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(12)));
  const payload = `v1.${expiresAt}.${nonce}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(payload));
  return { token: `${payload}.${b64url(sig)}`, expiresAt };
}

/** True only for a well-formed, correctly signed, unexpired token. Never throws. */
export async function verifySessionToken(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  try {
    const secret = sessionSecret();
    if (!secret || !token || token.length > 256) return false;
    const parts = token.split(".");
    if (parts.length !== 4 || parts[0] !== "v1") return false;
    const [, exp, nonce, sig] = parts;
    if (!/^\d{1,15}$/.test(exp) || !/^[A-Za-z0-9_-]{8,32}$/.test(nonce)) return false;
    const expiresAt = Number(exp);
    // Expired, or further in the future than a token we would ever issue.
    if (expiresAt <= now || expiresAt > now + SESSION_TTL_MS + 60_000) return false;
    const sigBytes = fromB64url(sig);
    if (!sigBytes || sigBytes.length !== 32) return false;
    // crypto.subtle.verify compares in constant time.
    return await crypto.subtle.verify("HMAC", await hmacKey(secret), sigBytes, enc.encode(`v1.${exp}.${nonce}`));
  } catch {
    return false;
  }
}
