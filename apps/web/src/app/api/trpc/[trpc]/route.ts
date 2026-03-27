import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { headers } from "next/headers";
import { appRouter, type Context } from "@continuum/api";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveTenantId } from "@/lib/tenant";

const handler = async (req: Request) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: async (): Promise<Context> => {
      const [session, tenantId] = await Promise.all([
        auth(),
        resolveTenantId(),
      ]);

      return {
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
    },
  });
};

export { handler as GET, handler as POST };
export const dynamic = "force-dynamic";
