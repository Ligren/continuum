import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { appRouter, createCallerFactory, type Context } from "@continuum/api";
import { tenants } from "@continuum/db";
import { auth } from "../auth";
import { db } from "../db";

const createCaller = createCallerFactory(appRouter);

/**
 * Server-side tRPC caller for use in Server Components and Server Actions.
 * Resolves session + tenant from headers on each request.
 */
export const trpc = cache(async () => {
  const [session, headerList] = await Promise.all([auth(), headers()]);
  const slug = headerList.get("x-tenant-slug");

  let tenantId: string | null = null;
  if (slug) {
    const [tenant] = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, slug));
    tenantId = tenant?.id ?? null;
  }

  const ctx: Context = {
    db,
    tenantId,
    user: session?.user
      ? {
          id: session.user.id,
          email: session.user.email!,
          name: session.user.name ?? null,
          role: session.user.role,
        }
      : null,
  };

  return createCaller(ctx);
});
