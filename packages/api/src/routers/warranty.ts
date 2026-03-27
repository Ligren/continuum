import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, count, desc, eq, sql, sum, isNull } from "drizzle-orm";
import {
  warrantyClaims,
  rmaItems,
  rmas,
  products,
  manufacturers,
  activityLog,
  users,
} from "@continuum/db";
import { WarrantyClaimStatus } from "@continuum/shared";
import { tenants } from "@continuum/db";
import { router, tenantProcedure } from "../trpc.js";
import {
  notifyWarrantyClaimApproved,
  notifyCreditReceived,
} from "../services/notifications.js";

const warrantyStatusEnum = z.enum([
  WarrantyClaimStatus.PENDING,
  WarrantyClaimStatus.SUBMITTED_TO_VENDOR,
  WarrantyClaimStatus.VENDOR_APPROVED,
  WarrantyClaimStatus.VENDOR_DENIED,
  WarrantyClaimStatus.CREDIT_RECEIVED,
]);

// Valid forward transitions
const CLAIM_TRANSITIONS: Record<string, string[]> = {
  pending: ["submitted_to_vendor"],
  submitted_to_vendor: ["vendor_approved", "vendor_denied"],
  vendor_approved: ["credit_received"],
  vendor_denied: [],
  credit_received: [],
};

export const warrantyRouter = router({
  list: tenantProcedure
    .input(
      z.object({
        status: warrantyStatusEnum.optional(),
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(100).default(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;
      const { status, page, limit } = input;
      const offset = (page - 1) * limit;

      const where = status
        ? and(
            eq(warrantyClaims.tenantId, tenantId),
            eq(warrantyClaims.status, status),
          )
        : eq(warrantyClaims.tenantId, tenantId);

      const [rows, [totalRow]] = await Promise.all([
        db
          .select({
            id: warrantyClaims.id,
            claimNumber: warrantyClaims.claimNumber,
            status: warrantyClaims.status,
            vendorClaimRef: warrantyClaims.vendorClaimRef,
            expectedCreditAmount: warrantyClaims.expectedCreditAmount,
            actualCreditAmount: warrantyClaims.actualCreditAmount,
            submittedAt: warrantyClaims.submittedAt,
            resolvedAt: warrantyClaims.resolvedAt,
            createdAt: warrantyClaims.createdAt,
            manufacturerName: manufacturers.name,
            manufacturerCode: manufacturers.code,
            rmaNumber: rmas.rmaNumber,
            productName: products.name,
            productSku: products.sku,
          })
          .from(warrantyClaims)
          .innerJoin(
            manufacturers,
            eq(warrantyClaims.manufacturerId, manufacturers.id),
          )
          .innerJoin(rmaItems, eq(warrantyClaims.rmaItemId, rmaItems.id))
          .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
          .innerJoin(products, eq(rmaItems.productId, products.id))
          .where(where)
          .orderBy(desc(warrantyClaims.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ count: count() }).from(warrantyClaims).where(where),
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

  getById: tenantProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;

      const [claim] = await db
        .select({
          claim: warrantyClaims,
          manufacturerName: manufacturers.name,
          manufacturerCode: manufacturers.code,
          manufacturerEmail: manufacturers.contactEmail,
          rmaItemId: rmaItems.id,
          rmaItemReason: rmaItems.reason,
          rmaItemReasonDetail: rmaItems.reasonDetail,
          rmaItemQuantity: rmaItems.quantity,
          productName: products.name,
          productSku: products.sku,
          productCategory: products.category,
          rmaId: rmas.id,
          rmaNumber: rmas.rmaNumber,
          rmaStatus: rmas.status,
          customerName: users.name,
          customerEmail: users.email,
        })
        .from(warrantyClaims)
        .innerJoin(
          manufacturers,
          eq(warrantyClaims.manufacturerId, manufacturers.id),
        )
        .innerJoin(rmaItems, eq(warrantyClaims.rmaItemId, rmaItems.id))
        .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
        .innerJoin(products, eq(rmaItems.productId, products.id))
        .innerJoin(users, eq(rmas.customerId, users.id))
        .where(
          and(
            eq(warrantyClaims.id, input.id),
            eq(warrantyClaims.tenantId, tenantId),
          ),
        );

      if (!claim) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Warranty claim not found",
        });
      }

      const activity = await db
        .select({
          id: activityLog.id,
          action: activityLog.action,
          metadata: activityLog.metadata,
          createdAt: activityLog.createdAt,
          performedByName: users.name,
        })
        .from(activityLog)
        .leftJoin(users, eq(activityLog.performedBy, users.id))
        .where(
          and(
            eq(activityLog.tenantId, tenantId),
            eq(activityLog.entityType, "warranty_claim"),
            eq(activityLog.entityId, input.id),
          ),
        )
        .orderBy(desc(activityLog.createdAt));

      return { ...claim, activity };
    }),

  updateStatus: tenantProcedure
    .input(
      z.object({
        claimId: z.string().uuid(),
        newStatus: warrantyStatusEnum,
        vendorClaimRef: z.string().max(100).optional(),
        actualCreditAmount: z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/)
          .optional(),
        notes: z.string().max(2000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db, tenantId, user } = ctx;

      const [claim] = await db
        .select()
        .from(warrantyClaims)
        .where(
          and(
            eq(warrantyClaims.id, input.claimId),
            eq(warrantyClaims.tenantId, tenantId),
          ),
        );

      if (!claim) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Warranty claim not found",
        });
      }

      const allowed = CLAIM_TRANSITIONS[claim.status] ?? [];
      if (!allowed.includes(input.newStatus)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition warranty claim from "${claim.status}" to "${input.newStatus}"`,
        });
      }

      const now = new Date();
      const updates: Record<string, unknown> = { status: input.newStatus };
      if (input.vendorClaimRef) updates.vendorClaimRef = input.vendorClaimRef;
      if (input.actualCreditAmount)
        updates.actualCreditAmount = input.actualCreditAmount;
      if (input.newStatus === WarrantyClaimStatus.SUBMITTED_TO_VENDOR)
        updates.submittedAt = now;
      if (
        input.newStatus === WarrantyClaimStatus.VENDOR_APPROVED ||
        input.newStatus === WarrantyClaimStatus.VENDOR_DENIED ||
        input.newStatus === WarrantyClaimStatus.CREDIT_RECEIVED
      )
        updates.resolvedAt = now;

      const [updated] = await db
        .update(warrantyClaims)
        .set(updates)
        .where(eq(warrantyClaims.id, claim.id))
        .returning();

      await db.insert(activityLog).values({
        tenantId,
        entityType: "warranty_claim",
        entityId: claim.id,
        action: "status_changed",
        performedBy: user.id,
        metadata: {
          oldStatus: claim.status,
          newStatus: input.newStatus,
          ...(input.vendorClaimRef
            ? { vendorClaimRef: input.vendorClaimRef }
            : {}),
          ...(input.actualCreditAmount
            ? { actualCreditAmount: input.actualCreditAmount }
            : {}),
          ...(input.notes ? { notes: input.notes } : {}),
        },
      });

      // Send email notifications for key transitions
      if (
        input.newStatus === WarrantyClaimStatus.VENDOR_APPROVED ||
        input.newStatus === WarrantyClaimStatus.CREDIT_RECEIVED
      ) {
        // Look up customer + RMA info for the notification
        const [claimDetail] = await db
          .select({
            customerEmail: users.email,
            customerName: users.name,
            rmaNumber: rmas.rmaNumber,
            productName: products.name,
            manufacturerName: manufacturers.name,
          })
          .from(warrantyClaims)
          .innerJoin(rmaItems, eq(warrantyClaims.rmaItemId, rmaItems.id))
          .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
          .innerJoin(users, eq(rmas.customerId, users.id))
          .innerJoin(products, eq(rmaItems.productId, products.id))
          .innerJoin(
            manufacturers,
            eq(warrantyClaims.manufacturerId, manufacturers.id),
          )
          .where(eq(warrantyClaims.id, claim.id));

        const [tenant] = await db
          .select({ name: tenants.name })
          .from(tenants)
          .where(eq(tenants.id, tenantId));
        const tn = tenant?.name ?? "Continuum";

        if (claimDetail) {
          if (input.newStatus === WarrantyClaimStatus.VENDOR_APPROVED) {
            notifyWarrantyClaimApproved({
              customerEmail: claimDetail.customerEmail,
              customerName: claimDetail.customerName ?? claimDetail.customerEmail,
              rmaNumber: claimDetail.rmaNumber,
              claimNumber: claim.claimNumber,
              manufacturerName: claimDetail.manufacturerName,
              productName: claimDetail.productName,
              creditAmount: input.actualCreditAmount ?? updated!.expectedCreditAmount ?? undefined,
              tenantName: tn,
            });
          } else if (input.newStatus === WarrantyClaimStatus.CREDIT_RECEIVED) {
            notifyCreditReceived({
              adminEmail: user.email,
              adminName: user.name ?? user.email,
              claimNumber: claim.claimNumber,
              manufacturerName: claimDetail.manufacturerName,
              amount: input.actualCreditAmount ?? updated!.actualCreditAmount ?? "0",
              tenantName: tn,
            });
          }
        }
      }

      return updated!;
    }),

  getStats: tenantProcedure.query(async ({ ctx }) => {
    const { db, tenantId } = ctx;

    const [pendingCount, expectedCredits, receivedCredits] = await Promise.all([
      db
        .select({ count: count() })
        .from(warrantyClaims)
        .where(
          and(
            eq(warrantyClaims.tenantId, tenantId),
            eq(warrantyClaims.status, "pending"),
          ),
        )
        .then((r) => r[0]?.count ?? 0),
      db
        .select({
          total: sum(warrantyClaims.expectedCreditAmount),
        })
        .from(warrantyClaims)
        .where(
          and(
            eq(warrantyClaims.tenantId, tenantId),
            isNull(warrantyClaims.resolvedAt),
          ),
        )
        .then((r) => r[0]?.total ?? "0"),
      db
        .select({
          total: sum(warrantyClaims.actualCreditAmount),
        })
        .from(warrantyClaims)
        .where(
          and(
            eq(warrantyClaims.tenantId, tenantId),
            eq(warrantyClaims.status, "credit_received"),
          ),
        )
        .then((r) => r[0]?.total ?? "0"),
    ]);

    return {
      pendingCount,
      totalExpectedCredits: expectedCredits,
      totalReceivedCredits: receivedCredits,
    };
  }),
});
