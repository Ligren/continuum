// ── RMA Status ────────────────────────────────────────────
export const RmaStatus = {
  DRAFT: "draft",
  SUBMITTED: "submitted",
  UNDER_REVIEW: "under_review",
  APPROVED: "approved",
  RECEIVING: "receiving",
  INSPECTING: "inspecting",
  DISPOSITION_ASSIGNED: "disposition_assigned",
  COMPLETED: "completed",
  REJECTED: "rejected",
  CANCELLED: "cancelled",
} as const;

export type RmaStatus = (typeof RmaStatus)[keyof typeof RmaStatus];

// ── RMA Item Reason ───────────────────────────────────────
export const RmaItemReason = {
  DEFECTIVE: "defective",
  WRONG_ITEM: "wrong_item",
  DAMAGED_SHIPPING: "damaged_shipping",
  WARRANTY_CLAIM: "warranty_claim",
  OVERSTOCK: "overstock",
  OTHER: "other",
} as const;

export type RmaItemReason = (typeof RmaItemReason)[keyof typeof RmaItemReason];

// ── Disposition ───────────────────────────────────────────
export const Disposition = {
  PENDING: "pending",
  RESTOCK: "restock",
  REPAIR: "repair",
  RETURN_TO_VENDOR: "return_to_vendor",
  SCRAP: "scrap",
} as const;

export type Disposition = (typeof Disposition)[keyof typeof Disposition];

// ── Warranty Claim Status ─────────────────────────────────
export const WarrantyClaimStatus = {
  PENDING: "pending",
  SUBMITTED_TO_VENDOR: "submitted_to_vendor",
  VENDOR_APPROVED: "vendor_approved",
  VENDOR_DENIED: "vendor_denied",
  CREDIT_RECEIVED: "credit_received",
} as const;

export type WarrantyClaimStatus =
  (typeof WarrantyClaimStatus)[keyof typeof WarrantyClaimStatus];

// ── Credit Type ───────────────────────────────────────────
export const CreditType = {
  WARRANTY: "warranty",
  RETURN_ALLOWANCE: "return_allowance",
  DEFECTIVE_PRODUCT: "defective_product",
  PRICING_ADJUSTMENT: "pricing_adjustment",
} as const;

export type CreditType = (typeof CreditType)[keyof typeof CreditType];

// ── Vendor Credit Status ──────────────────────────────────
export const VendorCreditStatus = {
  EXPECTED: "expected",
  CONFIRMED: "confirmed",
  RECEIVED: "received",
  APPLIED: "applied",
  DISPUTED: "disputed",
} as const;

export type VendorCreditStatus =
  (typeof VendorCreditStatus)[keyof typeof VendorCreditStatus];

// ── User Role ─────────────────────────────────────────────
export const UserRole = {
  ADMIN: "admin",
  CSR: "csr",
  WAREHOUSE: "warehouse",
  FINANCE: "finance",
  CUSTOMER: "customer",
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

// ── Order Status ──────────────────────────────────────────
export const OrderStatus = {
  FULFILLED: "fulfilled",
  PARTIAL: "partial",
  CANCELLED: "cancelled",
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
