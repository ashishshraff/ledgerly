import { NextRequest, NextResponse } from "next/server";

/**
 * Simple shared-password gate. This is deliberately not a full auth system
 * — there is exactly one user — but the app is internet-reachable, so an
 * unauthenticated visitor must not see card data or be able to call the
 * API. Replace with passkey/next-auth later without touching feature code,
 * since routes read the user via src/lib/auth.ts, not this cookie.
 */

const COOKIE = "ledgerly_auth";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname.startsWith("/_next")) {
    return NextResponse.next();
  }

  const expected = process.env.APP_PASSWORD;
  if (!expected) {
    // Fail closed: if no password is configured, refuse rather than
    // silently leaving the app open.
    return new NextResponse("APP_PASSWORD is not set.", { status: 500 });
  }

  const token = req.cookies.get(COOKIE)?.value;
  if (token === expected) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("from", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api/login).*)"],
};
