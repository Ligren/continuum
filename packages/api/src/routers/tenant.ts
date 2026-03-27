import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { count, desc, eq } from "drizzle-orm";
import { tenants, users, rmas } from "@continuum/db";
import { router, publicProcedure, protectedProcedure } from "../trpc.js";

export const tenantRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const { db, user } = ctx;

    if (user.role !== "admin") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Only admins can list tenants",
      });
    }

    const rows = await db
      .select()
      .from(tenants)
      .orderBy(desc(tenants.createdAt));

    // Get counts per tenant
    const stats = await Promise.all(
      rows.map(async (t) => {
        const [userCount, rmaCount] = await Promise.all([
          db
            .select({ count: count() })
            .from(users)
            .where(eq(users.tenantId, t.id))
            .then((r) => r[0]?.count ?? 0),
          db
            .select({ count: count() })
            .from(rmas)
            .where(eq(rmas.tenantId, t.id))
            .then((r) => r[0]?.count ?? 0),
        ]);
        return { ...t, userCount, rmaCount };
      }),
    );

    return stats;
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { db, user } = ctx;

      if (user.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can view tenant details",
        });
      }

      const [tenant] = await db
        .select()
        .from(tenants)
        .where(eq(tenants.id, input.id));

      if (!tenant) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Tenant not found",
        });
      }

      const [userCount, rmaCount, tenantUsers] = await Promise.all([
        db
          .select({ count: count() })
          .from(users)
          .where(eq(users.tenantId, tenant.id))
          .then((r) => r[0]?.count ?? 0),
        db
          .select({ count: count() })
          .from(rmas)
          .where(eq(rmas.tenantId, tenant.id))
          .then((r) => r[0]?.count ?? 0),
        db
          .select({
            id: users.id,
            email: users.email,
            name: users.name,
            role: users.role,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(eq(users.tenantId, tenant.id))
          .orderBy(users.role),
      ]);

      return { ...tenant, userCount, rmaCount, users: tenantUsers };
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(200),
        slug: z
          .string()
          .min(1)
          .max(100)
          .regex(
            /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
            "Slug must be lowercase alphanumeric with hyphens",
          ),
        settings: z.record(z.unknown()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db, user } = ctx;

      if (user.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can create tenants",
        });
      }

      // Check slug uniqueness
      const [existing] = await db
        .select({ id: tenants.id })
        .from(tenants)
        .where(eq(tenants.slug, input.slug));

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Slug "${input.slug}" is already taken`,
        });
      }

      const [tenant] = await db
        .insert(tenants)
        .values({
          name: input.name,
          slug: input.slug,
          settings: (input.settings as Record<string, unknown>) ?? {},
        })
        .returning();

      return tenant!;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).max(200).optional(),
        slug: z
          .string()
          .min(1)
          .max(100)
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
          .optional(),
        settings: z.record(z.unknown()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db, user } = ctx;

      if (user.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can update tenants",
        });
      }

      const [existing] = await db
        .select()
        .from(tenants)
        .where(eq(tenants.id, input.id));

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Tenant not found",
        });
      }

      if (input.slug && input.slug !== existing.slug) {
        const [slugTaken] = await db
          .select({ id: tenants.id })
          .from(tenants)
          .where(eq(tenants.slug, input.slug));
        if (slugTaken) {
          throw new TRPCError({
            code: "CONFLICT",
            message: `Slug "${input.slug}" is already taken`,
          });
        }
      }

      const updates: Record<string, unknown> = {};
      if (input.name) updates.name = input.name;
      if (input.slug) updates.slug = input.slug;
      if (input.settings) updates.settings = input.settings;

      const [updated] = await db
        .update(tenants)
        .set(updates)
        .where(eq(tenants.id, input.id))
        .returning();

      return updated!;
    }),

  /** Light endpoint — no auth required, used by layout to get tenant name */
  getCurrent: publicProcedure.query(async ({ ctx }) => {
    const { db, tenantId } = ctx;
    if (!tenantId) return null;

    const [tenant] = await db
      .select({ id: tenants.id, name: tenants.name, slug: tenants.slug })
      .from(tenants)
      .where(eq(tenants.id, tenantId));

    return tenant ?? null;
  }),
});
