import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "csr",
  "warehouse",
  "finance",
  "customer",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "fulfilled",
  "partial",
  "cancelled",
]);

export const rmaStatusEnum = pgEnum("rma_status", [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "receiving",
  "inspecting",
  "disposition_assigned",
  "completed",
  "rejected",
  "cancelled",
]);

export const rmaItemReasonEnum = pgEnum("rma_item_reason", [
  "defective",
  "wrong_item",
  "damaged_shipping",
  "warranty_claim",
  "overstock",
  "other",
]);

export const dispositionEnum = pgEnum("disposition", [
  "pending",
  "restock",
  "repair",
  "return_to_vendor",
  "scrap",
]);

export const warrantyClaimStatusEnum = pgEnum("warranty_claim_status", [
  "pending",
  "submitted_to_vendor",
  "vendor_approved",
  "vendor_denied",
  "credit_received",
]);

export const creditTypeEnum = pgEnum("credit_type", [
  "warranty",
  "return_allowance",
  "defective_product",
  "pricing_adjustment",
]);

export const vendorCreditStatusEnum = pgEnum("vendor_credit_status", [
  "expected",
  "confirmed",
  "received",
  "applied",
  "disputed",
]);
