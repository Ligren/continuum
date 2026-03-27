import { RmaStatus } from "./enums.js";

// ── Transition map ────────────────────────────────────────
// "any active state → cancelled" is handled separately via CANCELLABLE_STATUSES
// so the map only lists the forward-flow transitions.

const TERMINAL_STATUSES: ReadonlySet<RmaStatus> = new Set([
  RmaStatus.COMPLETED,
  RmaStatus.REJECTED,
  RmaStatus.CANCELLED,
]);

const CANCELLABLE_STATUSES: ReadonlySet<RmaStatus> = new Set(
  (Object.values(RmaStatus) as RmaStatus[]).filter(
    (s) => !TERMINAL_STATUSES.has(s),
  ),
);

export const RMA_TRANSITIONS: Record<RmaStatus, RmaStatus[]> = {
  [RmaStatus.DRAFT]: [RmaStatus.SUBMITTED, RmaStatus.CANCELLED],
  [RmaStatus.SUBMITTED]: [RmaStatus.UNDER_REVIEW, RmaStatus.CANCELLED],
  [RmaStatus.UNDER_REVIEW]: [
    RmaStatus.APPROVED,
    RmaStatus.REJECTED,
    RmaStatus.CANCELLED,
  ],
  [RmaStatus.APPROVED]: [RmaStatus.RECEIVING, RmaStatus.CANCELLED],
  [RmaStatus.RECEIVING]: [RmaStatus.INSPECTING, RmaStatus.CANCELLED],
  [RmaStatus.INSPECTING]: [
    RmaStatus.DISPOSITION_ASSIGNED,
    RmaStatus.CANCELLED,
  ],
  [RmaStatus.DISPOSITION_ASSIGNED]: [
    RmaStatus.COMPLETED,
    RmaStatus.CANCELLED,
  ],
  [RmaStatus.COMPLETED]: [],
  [RmaStatus.REJECTED]: [],
  [RmaStatus.CANCELLED]: [],
};

export function canTransition(from: RmaStatus, to: RmaStatus): boolean {
  return RMA_TRANSITIONS[from].includes(to);
}

export function getAvailableTransitions(status: RmaStatus): RmaStatus[] {
  return RMA_TRANSITIONS[status];
}

// ── Display helpers ───────────────────────────────────────

const STATUS_LABELS: Record<RmaStatus, string> = {
  [RmaStatus.DRAFT]: "Draft",
  [RmaStatus.SUBMITTED]: "Submitted",
  [RmaStatus.UNDER_REVIEW]: "Under Review",
  [RmaStatus.APPROVED]: "Approved",
  [RmaStatus.RECEIVING]: "Receiving",
  [RmaStatus.INSPECTING]: "Inspecting",
  [RmaStatus.DISPOSITION_ASSIGNED]: "Disposition Assigned",
  [RmaStatus.COMPLETED]: "Completed",
  [RmaStatus.REJECTED]: "Rejected",
  [RmaStatus.CANCELLED]: "Cancelled",
};

const STATUS_COLORS: Record<RmaStatus, string> = {
  [RmaStatus.DRAFT]: "bg-gray-100 text-gray-700",
  [RmaStatus.SUBMITTED]: "bg-blue-100 text-blue-700",
  [RmaStatus.UNDER_REVIEW]: "bg-yellow-100 text-yellow-800",
  [RmaStatus.APPROVED]: "bg-emerald-100 text-emerald-700",
  [RmaStatus.RECEIVING]: "bg-indigo-100 text-indigo-700",
  [RmaStatus.INSPECTING]: "bg-purple-100 text-purple-700",
  [RmaStatus.DISPOSITION_ASSIGNED]: "bg-orange-100 text-orange-700",
  [RmaStatus.COMPLETED]: "bg-green-100 text-green-800",
  [RmaStatus.REJECTED]: "bg-red-100 text-red-700",
  [RmaStatus.CANCELLED]: "bg-gray-100 text-gray-500",
};

export function getStatusLabel(status: RmaStatus): string {
  return STATUS_LABELS[status];
}

export function getStatusColor(status: RmaStatus): string {
  return STATUS_COLORS[status];
}

export function isTerminal(status: RmaStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function isCancellable(status: RmaStatus): boolean {
  return CANCELLABLE_STATUSES.has(status);
}
