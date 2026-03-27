import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, eq, ilike, desc } from "drizzle-orm";
import { products, manufacturers } from "@continuum/db";
import { router, tenantProcedure } from "../trpc.js";

export const productRouter = router({
  list: tenantProcedure
    .input(
      z.object({
        manufacturerId: z.string().uuid().optional(),
        search: z.string().max(200).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;

      const conditions = [eq(products.tenantId, tenantId)];
      if (input.manufacturerId)
        conditions.push(eq(products.manufacturerId, input.manufacturerId));
      if (input.search)
        conditions.push(ilike(products.name, `%${input.search}%`));

      return db
        .select({
          id: products.id,
          sku: products.sku,
          name: products.name,
          category: products.category,
          warrantyMonths: products.warrantyMonths,
          unitPrice: products.unitPrice,
          manufacturerName: manufacturers.name,
          manufacturerCode: manufacturers.code,
        })
        .from(products)
        .innerJoin(
          manufacturers,
          eq(products.manufacturerId, manufacturers.id),
        )
        .where(and(...conditions))
        .orderBy(desc(products.name));
    }),

  getById: tenantProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;

      const [product] = await db
        .select({
          id: products.id,
          sku: products.sku,
          name: products.name,
          category: products.category,
          warrantyMonths: products.warrantyMonths,
          unitPrice: products.unitPrice,
          manufacturerId: products.manufacturerId,
          manufacturerName: manufacturers.name,
          manufacturerCode: manufacturers.code,
          createdAt: products.createdAt,
        })
        .from(products)
        .innerJoin(
          manufacturers,
          eq(products.manufacturerId, manufacturers.id),
        )
        .where(
          and(eq(products.id, input.id), eq(products.tenantId, tenantId)),
        );

      if (!product) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Product not found",
        });
      }

      return product;
    }),
});
