import { z } from "zod";
import {
  RmaStatus,
  RmaItemReason,
  Disposition,
  VendorCreditStatus,
} from "./enums.js";

// ── Helpers ───────────────────────────────────────────────

const uuid = z.string().uuid();
const monetaryAmount = z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount");

// ── RMA ───────────────────────────────────────────────────

const rmaItemInputSchema = z.object({
  productId: uuid,
  orderItemId: uuid.optional(),
  quantity: z.number().int().positive().default(1),
  reason: z.enum([
    RmaItemReason.DEFECTIVE,
    RmaItemReason.WRONG_ITEM,
    RmaItemReason.DAMAGED_SHIPPING,
    RmaItemReason.WARRANTY_CLAIM,
    RmaItemReason.OVERSTOCK,
    RmaItemReason.OTHER,
  ]),
  reasonDetail: z.string().max(2000).optional(),
  imageUrls: z.array(z.string().url()).default([]),
});

export const createRmaSchema = z.object({
  customerId: uuid,
  notes: z.string().max(5000).optional(),
  items: z.array(rmaItemInputSchema).min(1, "At least one item is required"),
});

export const updateRmaStatusSchema = z.object({
  rmaId: uuid,
  newStatus: z.enum([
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
  ]),
  notes: z.string().max(5000).optional(),
});

// ── Disposition ───────────────────────────────────────────

export const assignDispositionSchema = z.object({
  rmaItemId: uuid,
  disposition: z.enum([
    Disposition.PENDING,
    Disposition.RESTOCK,
    Disposition.REPAIR,
    Disposition.RETURN_TO_VENDOR,
    Disposition.SCRAP,
  ]),
  notes: z.string().max(2000).optional(),
});

// ── Warranty Claims ───────────────────────────────────────

export const createWarrantyClaimSchema = z.object({
  rmaItemId: uuid,
  manufacturerId: uuid,
  expectedCreditAmount: monetaryAmount,
});

// ── Vendor Credits ────────────────────────────────────────

export const updateVendorCreditSchema = z.object({
  creditId: uuid,
  status: z.enum([
    VendorCreditStatus.EXPECTED,
    VendorCreditStatus.CONFIRMED,
    VendorCreditStatus.RECEIVED,
    VendorCreditStatus.APPLIED,
    VendorCreditStatus.DISPUTED,
  ]),
  actualAmount: monetaryAmount.optional(),
  invoiceRef: z.string().max(100).optional(),
});

// ── Re-export sub-schemas for consumers ───────────────────

export { rmaItemInputSchema };

export const emailSchema = z.string().email();
export const nonEmptyString = z.string().min(1);
