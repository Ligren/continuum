import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Tenant resolution middleware for the customer-facing portal.
 *
 * Extracts the subdomain from the request hostname:
 *   rocky-mountain.continuum.localhost:3000 → slug = "rocky-mountain"
 *
 * The slug is passed to server components and tRPC context via a
 * request header: x-tenant-slug
 *
 * For local development without subdomain routing, set:
 *   NEXT_PUBLIC_DEV_TENANT_SLUG=rocky-mountain
 *
 * /etc/hosts setup for local dev:
 *   127.0.0.1 continuum.localhost
 *   127.0.0.1 rocky-mountain.continuum.localhost
 *   127.0.0.1 admin.continuum.localhost
 */
export function middleware(request: NextRequest) {
  const hostname = request.headers.get("host") ?? "";
  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? "continuum.localhost:3000";

  // Strip port for comparison
  const domainBase = appDomain.replace(/:\d+$/, "");
  const hostnameBase = hostname.replace(/:\d+$/, "");

  let slug: string | null = null;

  // Extract subdomain: <slug>.continuum.localhost
  if (hostnameBase.endsWith(`.${domainBase}`) && hostnameBase !== domainBase) {
    slug = hostnameBase.replace(`.${domainBase}`, "");
  }

  // Fallback for local dev without subdomain routing
  if (!slug && process.env.NEXT_PUBLIC_DEV_TENANT_SLUG) {
    slug = process.env.NEXT_PUBLIC_DEV_TENANT_SLUG;
  }

  if (!slug) {
    // No tenant found — could be the bare domain or unknown subdomain
    // Let the request through (landing page or 404 handled by app)
    return NextResponse.next();
  }

  // Pass the tenant slug downstream via header
  const response = NextResponse.next();
  response.headers.set("x-tenant-slug", slug);

  // Also set on request headers so server components can read it
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-tenant-slug", slug);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  // Run on all routes except static files and Next.js internals
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
