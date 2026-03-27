import type { z } from "zod";
import type {
  createRmaSchema,
  updateRmaStatusSchema,
  assignDispositionSchema,
  createWarrantyClaimSchema,
  updateVendorCreditSchema,
  rmaItemInputSchema,
} from "./validators.js";
import type { RmaStatus } from "./enums.js";

// ── Inferred from Zod schemas ─────────────────────────────

export type CreateRmaInput = z.infer<typeof createRmaSchema>;
export type RmaItemInput = z.infer<typeof rmaItemInputSchema>;
export type UpdateRmaStatusInput = z.infer<typeof updateRmaStatusSchema>;
export type AssignDispositionInput = z.infer<typeof assignDispositionSchema>;
export type CreateWarrantyClaimInput = z.infer<typeof createWarrantyClaimSchema>;
export type UpdateVendorCreditInput = z.infer<typeof updateVendorCreditSchema>;

// ── Utility types ─────────────────────────────────────────

export interface StatusTransition {
  from: RmaStatus;
  to: RmaStatus;
  performedBy: string;
  notes?: string;
  timestamp: Date;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface TenantContext {
  tenantId: string;
  userId: string;
  userRole: string;
}
