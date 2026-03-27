import { date, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants.js";
import { users } from "./users.js";
import { orderStatusEnum } from "./enums.js";

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    orderNumber: text("order_number").notNull(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id),
    orderDate: date("order_date"),
    status: orderStatusEnum("status").notNull().default("fulfilled"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("orders_tenant_order_number_idx").on(t.tenantId, t.orderNumber),
    index("orders_tenant_customer_idx").on(t.tenantId, t.customerId),
  ],
);
