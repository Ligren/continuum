import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants.js";
import { users } from "./users.js";
import { rmaStatusEnum } from "./enums.js";

export const rmas = pgTable(
  "rmas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    rmaNumber: text("rma_number").unique().notNull(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => users.id),
    status: rmaStatusEnum("status").notNull().default("draft"),
    submittedAt: timestamp("submitted_at"),
    resolvedAt: timestamp("resolved_at"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("rmas_tenant_rma_number_idx").on(t.tenantId, t.rmaNumber),
    index("rmas_tenant_customer_idx").on(t.tenantId, t.customerId),
    index("rmas_tenant_status_idx").on(t.tenantId, t.status),
  ],
);
