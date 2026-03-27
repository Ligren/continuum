import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  and,
  count,
  desc,
  eq,
  sql,
  avg,
  isNotNull,
} from "drizzle-orm";
import {
  rmas,
  rmaItems,
  users,
  products,
  manufacturers,
  orderItems,
  orders,
  activityLog,
  warrantyClaims,
} from "@continuum/db";
import {
  RmaStatus,
  RmaItemReason,
  Disposition,
  createRmaSchema,
  updateRmaStatusSchema,
  assignDispositionSchema,
} from "@continuum/shared";
import { canTransition } from "@continuum/shared";
import { router, tenantProcedure } from "../trpc.js";
import {
  notifyRmaSubmitted,
  notifyRmaApproved,
  notifyRmaRejected,
  notifyDispositionAssigned,
} from "../services/notifications.js";
import { tenants } from "@continuum/db";

export const rmaRouter = router({
  list: tenantProcedure
    .input(
      z.object({
        status: z
          .enum([
            RmaStatus.DRAFT,
            RmaStatus.SUBMITTED,
            RmaStatus.UNDER_REVIEW,
            RmaStatus.APPROVED,
            RmaStatus.RECEIVING,
            RmaStatus.INSPECTING,
            RmaStatus.DISPOSITION_ASSIGNED,
            RmaStatus.COMPLETED,
            RmaStatus.REJECTED,
            RmaStatus.CANCELLED,
          ])
          .optional(),
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(100).default(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;
      const { status, page, limit } = input;
      const offset = (page - 1) * limit;

      const where = status
        ? and(eq(rmas.tenantId, tenantId), eq(rmas.status, status))
        : eq(rmas.tenantId, tenantId);

      const [rows, [totalRow]] = await Promise.all([
        db
          .select({
            id: rmas.id,
            rmaNumber: rmas.rmaNumber,
            status: rmas.status,
            notes: rmas.notes,
            submittedAt: rmas.submittedAt,
            resolvedAt: rmas.resolvedAt,
            createdAt: rmas.createdAt,
            customerName: users.name,
            customerEmail: users.email,
            itemCount: count(rmaItems.id),
          })
          .from(rmas)
          .innerJoin(users, eq(rmas.customerId, users.id))
          .leftJoin(rmaItems, eq(rmaItems.rmaId, rmas.id))
          .where(where)
          .groupBy(rmas.id, users.name, users.email)
          .orderBy(desc(rmas.createdAt))
          .limit(limit)
          .offset(offset),
        db
          .select({ count: count() })
          .from(rmas)
          .where(where),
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

      const [rma] = await db
        .select()
        .from(rmas)
        .where(and(eq(rmas.id, input.id), eq(rmas.tenantId, tenantId)));

      if (!rma) {
        throw new TRPCError({ code: "NOT_FOUND", message: "RMA not found" });
      }

      const [items, customer, activity] = await Promise.all([
        db
          .select({
            id: rmaItems.id,
            quantity: rmaItems.quantity,
            reason: rmaItems.reason,
            reasonDetail: rmaItems.reasonDetail,
            imageUrls: rmaItems.imageUrls,
            disposition: rmaItems.disposition,
            dispositionAssignedAt: rmaItems.dispositionAssignedAt,
            productId: products.id,
            productName: products.name,
            productSku: products.sku,
            manufacturerName: manufacturers.name,
            orderItemId: rmaItems.orderItemId,
            serialNumber: orderItems.serialNumber,
            orderNumber: orders.orderNumber,
          })
          .from(rmaItems)
          .innerJoin(products, eq(rmaItems.productId, products.id))
          .innerJoin(
            manufacturers,
            eq(products.manufacturerId, manufacturers.id),
          )
          .leftJoin(orderItems, eq(rmaItems.orderItemId, orderItems.id))
          .leftJoin(orders, eq(orderItems.orderId, orders.id))
          .where(eq(rmaItems.rmaId, rma.id)),
        db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, rma.customerId))
          .then((r) => r[0]),
        db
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
              eq(activityLog.entityType, "rma"),
              eq(activityLog.entityId, rma.id),
            ),
          )
          .orderBy(desc(activityLog.createdAt)),
      ]);

      return { ...rma, customer, items, activity };
    }),

  create: tenantProcedure
    .input(createRmaSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, tenantId, user } = ctx;

      // Generate RMA number
      const [lastRma] = await db
        .select({ rmaNumber: rmas.rmaNumber })
        .from(rmas)
        .where(eq(rmas.tenantId, tenantId))
        .orderBy(desc(rmas.createdAt))
        .limit(1);

      const year = new Date().getFullYear();
      let seq = 1;
      if (lastRma) {
        const parts = lastRma.rmaNumber.split("-");
        const lastSeq = parseInt(parts[parts.length - 1]!, 10);
        if (!isNaN(lastSeq)) seq = lastSeq + 1;
      }
      const rmaNumber = `RMA-${year}-${String(seq).padStart(4, "0")}`;

      const [rma] = await db
        .insert(rmas)
        .values({
          tenantId,
          rmaNumber,
          customerId: input.customerId,
          status: "draft",
          notes: input.notes,
        })
        .returning();

      await db.insert(rmaItems).values(
        input.items.map((item) => ({
          rmaId: rma!.id,
          productId: item.productId,
          orderItemId: item.orderItemId,
          quantity: item.quantity,
          reason: item.reason,
          reasonDetail: item.reasonDetail,
          imageUrls: item.imageUrls,
        })),
      );

      await db.insert(activityLog).values({
        tenantId,
        entityType: "rma",
        entityId: rma!.id,
        action: "created",
        performedBy: user.id,
        metadata: { status: "draft", itemCount: input.items.length },
      });

      return rma!;
    }),

  updateStatus: tenantProcedure
    .input(updateRmaStatusSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, tenantId, user } = ctx;

      const [rma] = await db
        .select()
        .from(rmas)
        .where(and(eq(rmas.id, input.rmaId), eq(rmas.tenantId, tenantId)));

      if (!rma) {
        throw new TRPCError({ code: "NOT_FOUND", message: "RMA not found" });
      }

      const currentStatus = rma.status as RmaStatus;
      if (!canTransition(currentStatus, input.newStatus)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition from "${currentStatus}" to "${input.newStatus}"`,
        });
      }

      const now = new Date();
      const updates: Record<string, unknown> = { status: input.newStatus };
      if (input.newStatus === RmaStatus.SUBMITTED) updates.submittedAt = now;
      if (
        input.newStatus === RmaStatus.COMPLETED ||
        input.newStatus === RmaStatus.REJECTED ||
        input.newStatus === RmaStatus.CANCELLED
      ) {
        updates.resolvedAt = now;
      }

      const [updated] = await db
        .update(rmas)
        .set(updates)
        .where(eq(rmas.id, rma.id))
        .returning();

      await db.insert(activityLog).values({
        tenantId,
        entityType: "rma",
        entityId: rma.id,
        action: "status_changed",
        performedBy: user.id,
        metadata: {
          oldStatus: currentStatus,
          newStatus: input.newStatus,
          ...(input.notes ? { notes: input.notes } : {}),
        },
      });

      // Send email notifications (fire-and-forget)
      const [customer] = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, rma.customerId));
      const [tenant] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, tenantId));
      const tn = tenant?.name ?? "Continuum";

      if (customer) {
        if (input.newStatus === RmaStatus.SUBMITTED) {
          const itemCount = await db
            .select({ count: count() })
            .from(rmaItems)
            .where(eq(rmaItems.rmaId, rma.id))
            .then((r) => r[0]?.count ?? 0);
          notifyRmaSubmitted({
            customerEmail: customer.email,
            customerName: customer.name ?? customer.email,
            rmaNumber: rma.rmaNumber,
            itemCount,
            tenantName: tn,
          });
        } else if (input.newStatus === RmaStatus.APPROVED) {
          notifyRmaApproved({
            customerEmail: customer.email,
            customerName: customer.name ?? customer.email,
            rmaNumber: rma.rmaNumber,
            tenantName: tn,
            notes: input.notes,
          });
        } else if (input.newStatus === RmaStatus.REJECTED) {
          notifyRmaRejected({
            customerEmail: customer.email,
            customerName: customer.name ?? customer.email,
            rmaNumber: rma.rmaNumber,
            tenantName: tn,
            reason: input.notes,
          });
        }
      }

      return updated!;
    }),

  assignDisposition: tenantProcedure
    .input(assignDispositionSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, tenantId, user } = ctx;

      const [item] = await db
        .select({
          rmaItem: rmaItems,
          rma: rmas,
          product: products,
        })
        .from(rmaItems)
        .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
        .innerJoin(products, eq(rmaItems.productId, products.id))
        .where(
          and(
            eq(rmaItems.id, input.rmaItemId),
            eq(rmas.tenantId, tenantId),
          ),
        );

      if (!item) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "RMA item not found",
        });
      }

      const now = new Date();
      const [updated] = await db
        .update(rmaItems)
        .set({
          disposition: input.disposition,
          dispositionAssignedBy: user.id,
          dispositionAssignedAt: now,
        })
        .where(eq(rmaItems.id, input.rmaItemId))
        .returning();

      await db.insert(activityLog).values({
        tenantId,
        entityType: "rma",
        entityId: item.rma.id,
        action: "disposition_assigned",
        performedBy: user.id,
        metadata: {
          rmaItemId: input.rmaItemId,
          disposition: input.disposition,
          productName: item.product.name,
          ...(input.notes ? { notes: input.notes } : {}),
        },
      });

      // Send disposition notification
      const [dispCustomer] = await db
        .select({ email: users.email, name: users.name })
        .from(users)
        .where(eq(users.id, item.rma.customerId));
      const [dispTenant] = await db
        .select({ name: tenants.name })
        .from(tenants)
        .where(eq(tenants.id, tenantId));
      if (dispCustomer) {
        notifyDispositionAssigned({
          customerEmail: dispCustomer.email,
          customerName: dispCustomer.name ?? dispCustomer.email,
          rmaNumber: item.rma.rmaNumber,
          productName: item.product.name,
          disposition: input.disposition,
          tenantName: dispTenant?.name ?? "Continuum",
        });
      }

      // Auto-create warranty claim when returning a warranty_claim item to vendor
      if (
        input.disposition === Disposition.RETURN_TO_VENDOR &&
        item.rmaItem.reason === RmaItemReason.WARRANTY_CLAIM
      ) {
        const [lastClaim] = await db
          .select({ claimNumber: warrantyClaims.claimNumber })
          .from(warrantyClaims)
          .where(eq(warrantyClaims.tenantId, tenantId))
          .orderBy(desc(warrantyClaims.createdAt))
          .limit(1);

        const year = new Date().getFullYear();
        let seq = 1;
        if (lastClaim) {
          const parts = lastClaim.claimNumber.split("-");
          const lastSeq = parseInt(parts[parts.length - 1]!, 10);
          if (!isNaN(lastSeq)) seq = lastSeq + 1;
        }
        const claimNumber = `WC-${year}-${String(seq).padStart(4, "0")}`;

        const [claim] = await db
          .insert(warrantyClaims)
          .values({
            tenantId,
            rmaItemId: input.rmaItemId,
            manufacturerId: item.product.manufacturerId,
            claimNumber,
            status: "pending",
            expectedCreditAmount: item.product.unitPrice,
          })
          .returning();

        await db.insert(activityLog).values({
          tenantId,
          entityType: "warranty_claim",
          entityId: claim!.id,
          action: "created",
          performedBy: user.id,
          metadata: {
            claimNumber,
            rmaNumber: item.rma.rmaNumber,
            productName: item.product.name,
            autoCreated: true,
          },
        });
      }

      return updated!;
    }),

  getStats: tenantProcedure.query(async ({ ctx }) => {
    const { db, tenantId } = ctx;

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [statusCounts, resolutionTime, monthlyItems] = await Promise.all([
      db
        .select({ status: rmas.status, count: count() })
        .from(rmas)
        .where(eq(rmas.tenantId, tenantId))
        .groupBy(rmas.status),
      db
        .select({
          avgDays: avg(
            sql`EXTRACT(EPOCH FROM (${rmas.resolvedAt} - ${rmas.submittedAt})) / 86400`,
          ),
        })
        .from(rmas)
        .where(
          and(
            eq(rmas.tenantId, tenantId),
            isNotNull(rmas.resolvedAt),
            isNotNull(rmas.submittedAt),
          ),
        ),
      db
        .select({ count: count() })
        .from(rmaItems)
        .innerJoin(rmas, eq(rmaItems.rmaId, rmas.id))
        .where(
          and(
            eq(rmas.tenantId, tenantId),
            sql`${rmas.createdAt} >= ${startOfMonth}`,
          ),
        ),
    ]);

    const byStatus = Object.fromEntries(
      statusCounts.map((r) => [r.status, r.count]),
    );

    return {
      byStatus,
      avgResolutionDays: resolutionTime[0]?.avgDays
        ? Number(Number(resolutionTime[0].avgDays).toFixed(1))
        : null,
      itemsThisMonth: monthlyItems[0]?.count ?? 0,
    };
  }),
});
