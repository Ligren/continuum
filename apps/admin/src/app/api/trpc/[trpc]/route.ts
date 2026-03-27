import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { headers } from "next/headers";
import { appRouter, type Context } from "@continuum/api";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const handler = async (req: Request) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: async (): Promise<Context> => {
      const [session, headerList] = await Promise.all([auth(), headers()]);

      // Admin middleware sets tenantId from session
      const tenantId =
        headerList.get("x-tenant-id") ?? session?.user?.tenantId ?? null;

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
