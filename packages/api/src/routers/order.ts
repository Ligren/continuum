import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  orders,
  orderItems,
  products,
  manufacturers,
  users,
} from "@continuum/db";
import { router, tenantProcedure } from "../trpc.js";

export const orderRouter = router({
  listByCustomer: tenantProcedure
    .input(z.object({ customerId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;

      const orderRows = await db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          orderDate: orders.orderDate,
          status: orders.status,
          createdAt: orders.createdAt,
          customerName: users.name,
          customerEmail: users.email,
        })
        .from(orders)
        .innerJoin(users, eq(orders.customerId, users.id))
        .where(
          and(
            eq(orders.tenantId, tenantId),
            eq(orders.customerId, input.customerId),
          ),
        )
        .orderBy(desc(orders.createdAt));

      if (orderRows.length === 0) return [];

      const orderIds = orderRows.map((o) => o.id);
      const allItems = await db
        .select({
          id: orderItems.id,
          orderId: orderItems.orderId,
          quantity: orderItems.quantity,
          unitPrice: orderItems.unitPrice,
          serialNumber: orderItems.serialNumber,
          productId: products.id,
          productName: products.name,
          productSku: products.sku,
          manufacturerName: manufacturers.name,
        })
        .from(orderItems)
        .innerJoin(products, eq(orderItems.productId, products.id))
        .innerJoin(
          manufacturers,
          eq(products.manufacturerId, manufacturers.id),
        )
        .where(inArray(orderItems.orderId, orderIds));

      const itemsByOrder = new Map<string, typeof allItems>();
      for (const item of allItems) {
        const arr = itemsByOrder.get(item.orderId) ?? [];
        arr.push(item);
        itemsByOrder.set(item.orderId, arr);
      }

      return orderRows.map((order) => ({
        ...order,
        items: itemsByOrder.get(order.id) ?? [],
      }));
    }),

  getById: tenantProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { db, tenantId } = ctx;

      const [order] = await db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          orderDate: orders.orderDate,
          status: orders.status,
          createdAt: orders.createdAt,
          customerName: users.name,
          customerEmail: users.email,
        })
        .from(orders)
        .innerJoin(users, eq(orders.customerId, users.id))
        .where(
          and(eq(orders.id, input.id), eq(orders.tenantId, tenantId)),
        );

      if (!order) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Order not found",
        });
      }

      const items = await db
        .select({
          id: orderItems.id,
          quantity: orderItems.quantity,
          unitPrice: orderItems.unitPrice,
          serialNumber: orderItems.serialNumber,
          productId: products.id,
          productName: products.name,
          productSku: products.sku,
          productCategory: products.category,
          manufacturerName: manufacturers.name,
          manufacturerCode: manufacturers.code,
        })
        .from(orderItems)
        .innerJoin(products, eq(orderItems.productId, products.id))
        .innerJoin(
          manufacturers,
          eq(products.manufacturerId, manufacturers.id),
        )
        .where(eq(orderItems.orderId, order.id));

      return { ...order, items };
    }),
});
