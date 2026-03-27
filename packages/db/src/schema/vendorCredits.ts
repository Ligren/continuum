import {
  date,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants.js";
import { warrantyClaims } from "./warrantyClaims.js";
import { manufacturers } from "./manufacturers.js";
import { creditTypeEnum, vendorCreditStatusEnum } from "./enums.js";

export const vendorCredits = pgTable(
  "vendor_credits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    warrantyClaimId: uuid("warranty_claim_id").references(
      () => warrantyClaims.id,
    ),
    manufacturerId: uuid("manufacturer_id")
      .notNull()
      .references(() => manufacturers.id),
    creditType: creditTypeEnum("credit_type").notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    status: vendorCreditStatusEnum("status").notNull().default("expected"),
    invoiceRef: text("invoice_ref"),
    dueDate: date("due_date"),
    receivedAt: timestamp("received_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("vendor_credits_tenant_manufacturer_idx").on(
      t.tenantId,
      t.manufacturerId,
    ),
    index("vendor_credits_tenant_status_idx").on(t.tenantId, t.status),
  ],
);
