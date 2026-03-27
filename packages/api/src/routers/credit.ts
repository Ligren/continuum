import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, count, desc, eq, gte, lte, sql, sum } from "drizzle-orm";
import {
  vendorCredits,
  manufacturers,
  warrantyClaims,
  activityLog,
} from "@continuum/db";
import { VendorCreditStatus } from "@continuum/shared";
import { router, tenantProcedure } from "../trpc.js";

const creditStatusEnum = z.enum([
  VendorCreditStatus.EXPECTED,
  VendorCreditStatus.CONFIRMED,
  VendorCreditStatus.RECEIVED,
  VendorCreditStatus.APPLIED,
  VendorCreditStatus.DISPUTED,
]);

export const creditRouter = router({
  list: tenantProcedure
    .input(
      z.object({
        manufacturerId: z.string().uuid().optional(),
        status: creditStatusEnum.optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(100).default(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;
      const { manufacturerId, status, dateFrom, dateTo, page, limit } = input;
      const offset = (page - 1) * limit;

      const conditions = [eq(vendorCredits.tenantId, tenantId)];
      if (manufacturerId)
        conditions.push(eq(vendorCredits.manufacturerId, manufacturerId));
      if (status) conditions.push(eq(vendorCredits.status, status));
      if (dateFrom)
        conditions.push(gte(vendorCredits.createdAt, new Date(dateFrom)));
      if (dateTo)
        conditions.push(lte(vendorCredits.createdAt, new Date(dateTo)));

      const where = and(...conditions);

      const [rows, [totalRow]] = await Promise.all([
        db
          .select({
            id: vendorCredits.id,
            creditType: vendorCredits.creditType,
            amount: vendorCredits.amount,
            status: vendorCredits.status,
            invoiceRef: vendorCredits.invoiceRef,
            dueDate: vendorCredits.dueDate,
            receivedAt: vendorCredits.receivedAt,
            createdAt: vendorCredits.createdAt,
            manufacturerName: manufacturers.name,
            manufacturerCode: manufacturers.code,
            claimNumber: warrantyClaims.claimNumber,
          })
          .from(vendorCredits)
          .innerJoin(
            manufacturers,
            eq(vendorCredits.manufacturerId, manufacturers.id),
          )
          .leftJoin(
            warrantyClaims,
            eq(vendorCredits.warrantyClaimId, warrantyClaims.id),
          )
          .where(where)
          .orderBy(desc(vendorCredits.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ count: count() }).from(vendorCredits).where(where),
      ]);

      const total = totalRow?.count ?? 0;
      return {
        data: rows,
        total,
        page,
        pageSize: limit,
        totalPages: Math.ceil(total / limit),
      };
    }),

  update: tenantProcedure
    .input(
      z.object({
        creditId: z.string().uuid(),
        status: creditStatusEnum.optional(),
        amount: z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/)
          .optional(),
        invoiceRef: z.string().max(100).optional(),
        notes: z.string().max(2000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db, tenantId, user } = ctx;

      const [credit] = await db
        .select()
        .from(vendorCredits)
        .where(
          and(
            eq(vendorCredits.id, input.creditId),
            eq(vendorCredits.tenantId, tenantId),
          ),
        );

      if (!credit) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Vendor credit not found",
        });
      }

      const updates: Record<string, unknown> = {};
      if (input.status) updates.status = input.status;
      if (input.amount) updates.amount = input.amount;
      if (input.invoiceRef !== undefined) updates.invoiceRef = input.invoiceRef;
      if (input.status === VendorCreditStatus.RECEIVED)
        updates.receivedAt = new Date();

      const [updated] = await db
        .update(vendorCredits)
        .set(updates)
        .where(eq(vendorCredits.id, credit.id))
        .returning();

      await db.insert(activityLog).values({
        tenantId,
        entityType: "vendor_credit",
        entityId: credit.id,
        action: input.status ? "status_changed" : "updated",
        performedBy: user.id,
        metadata: {
          ...(input.status
            ? { oldStatus: credit.status, newStatus: input.status }
            : {}),
          ...(input.amount ? { amount: input.amount } : {}),
          ...(input.invoiceRef ? { invoiceRef: input.invoiceRef } : {}),
          ...(input.notes ? { notes: input.notes } : {}),
        },
      });

      return updated!;
    }),

  getSummary: tenantProcedure.query(async ({ ctx }) => {
    const { db, tenantId } = ctx;

    const [byStatus, byManufacturer] = await Promise.all([
      db
        .select({
          status: vendorCredits.status,
          total: sum(vendorCredits.amount),
          count: count(),
        })
        .from(vendorCredits)
        .where(eq(vendorCredits.tenantId, tenantId))
        .groupBy(vendorCredits.status),
      db
        .select({
          manufacturerId: manufacturers.id,
          manufacturerName: manufacturers.name,
          manufacturerCode: manufacturers.code,
          total: sum(vendorCredits.amount),
          count: count(),
        })
        .from(vendorCredits)
        .innerJoin(
          manufacturers,
          eq(vendorCredits.manufacturerId, manufacturers.id),
        )
        .where(eq(vendorCredits.tenantId, tenantId))
        .groupBy(manufacturers.id, manufacturers.name, manufacturers.code),
    ]);

    return { byStatus, byManufacturer };
  }),
});
