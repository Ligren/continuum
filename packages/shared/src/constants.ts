import type {
  RmaItemReason,
  Disposition,
  CreditType,
  VendorCreditStatus,
  WarrantyClaimStatus,
} from "./enums.js";

export const REASON_LABELS: Record<RmaItemReason, string> = {
  defective: "Defective Product",
  wrong_item: "Wrong Item Received",
  damaged_shipping: "Damaged in Shipping",
  warranty_claim: "Warranty Claim",
  overstock: "Overstock / Unused",
  other: "Other",
};

export const DISPOSITION_LABELS: Record<Disposition, string> = {
  pending: "Pending",
  restock: "Restock",
  repair: "Repair",
  return_to_vendor: "Return to Vendor",
  scrap: "Scrap",
};

export const CREDIT_TYPE_LABELS: Record<CreditType, string> = {
  warranty: "Warranty",
  return_allowance: "Return Allowance",
  defective_product: "Defective Product",
  pricing_adjustment: "Pricing Adjustment",
};

export const CREDIT_STATUS_LABELS: Record<VendorCreditStatus, string> = {
  expected: "Expected",
  confirmed: "Confirmed",
  received: "Received",
  applied: "Applied",
  disputed: "Disputed",
};

export const WARRANTY_CLAIM_STATUS_LABELS: Record<WarrantyClaimStatus, string> =
  {
    pending: "Pending",
    submitted_to_vendor: "Submitted to Vendor",
    vendor_approved: "Vendor Approved",
    vendor_denied: "Vendor Denied",
    credit_received: "Credit Received",
  };
