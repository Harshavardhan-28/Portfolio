import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";

// First line of defence for the admin dashboard: requests for /dashboard/**
// without a valid session cookie are redirected to /admin before rendering.
// (In Next 16 the proxy always runs on the Node.js runtime; the token check
// uses Web Crypto so it works in either runtime.) The dashboard layout, every
// page and every server action check the session again themselves.

export async function proxy(request: NextRequest) {
  if (await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/admin", request.url));
}

export const config = {
  matcher: ["/dashboard", "/dashboard/:path*"],
};
