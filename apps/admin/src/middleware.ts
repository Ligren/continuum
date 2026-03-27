import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Admin dashboard middleware.
 *
 * - Requires an authenticated user
 * - Requires role 'admin' or 'csr'
 * - Tenant comes from the user's session (user.tenantId)
 *
 * Uses getToken() instead of auth() to avoid pulling Node.js-only
 * deps (bcryptjs) into the Edge Runtime.
 *
 * /etc/hosts for local dev:
 *   127.0.0.1 admin.continuum.localhost
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow auth routes through
  if (pathname.startsWith("/api/auth") || pathname.startsWith("/auth")) {
    return NextResponse.next();
  }

  const token = await getToken({ req, secret: process.env.AUTH_SECRET });

  // Not authenticated — redirect to sign in
  if (!token) {
    const signInUrl = new URL("/auth/signin", req.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", req.nextUrl.href);
    return NextResponse.redirect(signInUrl);
  }

  // Check role — only admin and csr can access admin dashboard
  const role = token.role as string | undefined;
  if (role !== "admin" && role !== "csr") {
    return new NextResponse("Forbidden: insufficient permissions", {
      status: 403,
    });
  }

  // Pass tenantId from JWT as a header for tRPC context
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-tenant-id", token.tenantId as string);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
