import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { tenants } from "@continuum/db";
import { db } from "./db";

/**
 * Read the tenant slug set by middleware and resolve it to a full tenant record.
 * Call from server components / route handlers only.
 */
export async function resolveTenant() {
  const headerList = await headers();
  const slug = headerList.get("x-tenant-slug");
  if (!slug) return null;

  const [tenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, slug));

  return tenant ?? null;
}

/**
 * Resolve tenant slug to just the ID (lighter query for tRPC context).
 */
export async function resolveTenantId(): Promise<string | null> {
  const headerList = await headers();
  const slug = headerList.get("x-tenant-slug");
  if (!slug) return null;

  const [tenant] = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.slug, slug));

  return tenant?.id ?? null;
}

/**
 * Get just the slug from middleware headers (no DB call).
 */
export async function getTenantSlug(): Promise<string | null> {
  const headerList = await headers();
  return headerList.get("x-tenant-slug");
}
