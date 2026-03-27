import {
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants.js";
import { rmaItems } from "./rmaItems.js";
import { manufacturers } from "./manufacturers.js";
import { warrantyClaimStatusEnum } from "./enums.js";

export const warrantyClaims = pgTable(
  "warranty_claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    rmaItemId: uuid("rma_item_id")
      .notNull()
      .references(() => rmaItems.id),
    manufacturerId: uuid("manufacturer_id")
      .notNull()
      .references(() => manufacturers.id),
    claimNumber: text("claim_number").notNull(),
    status: warrantyClaimStatusEnum("status").notNull().default("pending"),
    vendorClaimRef: text("vendor_claim_ref"),
    expectedCreditAmount: numeric("expected_credit_amount", {
      precision: 10,
      scale: 2,
    }),
    actualCreditAmount: numeric("actual_credit_amount", {
      precision: 10,
      scale: 2,
    }),
    submittedAt: timestamp("submitted_at"),
    resolvedAt: timestamp("resolved_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("warranty_claims_tenant_claim_idx").on(t.tenantId, t.claimNumber),
    index("warranty_claims_tenant_manufacturer_idx").on(
      t.tenantId,
      t.manufacturerId,
    ),
  ],
);
