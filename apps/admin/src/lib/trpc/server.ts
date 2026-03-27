import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { appRouter, createCallerFactory, type Context } from "@continuum/api";
import { auth } from "../auth";
import { db } from "../db";

const createCaller = createCallerFactory(appRouter);

/**
 * Server-side tRPC caller for use in Server Components and Server Actions.
 * Tenant comes from session (set by middleware as x-tenant-id header).
 */
export const trpc = cache(async () => {
  const [session, headerList] = await Promise.all([auth(), headers()]);

  // Admin middleware sets this from session.user.tenantId
  const tenantId =
    headerList.get("x-tenant-id") ?? session?.user?.tenantId ?? null;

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
