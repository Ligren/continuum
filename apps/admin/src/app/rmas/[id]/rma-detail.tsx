"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";
import { StatusBadge } from "@/components/status-badge";
import {
  RmaStatus,
  getStatusLabel,
  getStatusColor,
  getAvailableTransitions,
  isTerminal,
  isCancellable,
  REASON_LABELS,
  DISPOSITION_LABELS,
  WARRANTY_CLAIM_STATUS_LABELS,
  type RmaStatus as RmaStatusType,
  type RmaItemReason,
  type Disposition,
  type WarrantyClaimStatus,
} from "@continuum/shared";

// ── Types ─────────────────────────────────────────────────

interface RmaItem {
  id: string;
  quantity: number;
  reason: string;
  reasonDetail: string | null;
  imageUrls: string[] | null;
  disposition: string | null;
  dispositionAssignedAt: Date | null;
  productId: string;
  productName: string;
  productSku: string;
  manufacturerName: string;
  orderItemId: string | null;
  orderNumber: string | null;
  serialNumber: string | null;
}

interface ActivityEntry {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  performedByName: string | null;
}

interface RmaData {
  id: string;
  tenantId: string;
  rmaNumber: string;
  customerId: string;
  status: string;
  notes: string | null;
  submittedAt: Date | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  customer: { id: string; name: string | null; email: string } | undefined;
  items: RmaItem[];
  activity: ActivityEntry[];
}

interface WarrantyClaim {
  id: string;
  claimNumber: string;
  status: string;
  expectedCreditAmount: string | null;
  actualCreditAmount: string | null;
  manufacturerName: string;
  productName: string;
  rmaItemId: string;
}

// ── Action button labels ──────────────────────────────────

const ACTION_LABELS: Partial<Record<RmaStatusType, string>> = {
  under_review: "Start Review",
  approved: "Approve",
  rejected: "Reject",
  receiving: "Mark Received",
  inspecting: "Begin Inspection",
  disposition_assigned: "Assign Dispositions",
  completed: "Complete",
  cancelled: "Cancel",
};

const ACTION_STYLES: Partial<Record<RmaStatusType, string>> = {
  approved: "bg-emerald-600 text-white hover:bg-emerald-700",
  rejected: "bg-red-600 text-white hover:bg-red-700",
  completed: "bg-green-600 text-white hover:bg-green-700",
  cancelled: "border border-red-300 text-red-700 hover:bg-red-50",
};

const DISPOSITION_OPTIONS: { value: Disposition; label: string }[] = [
  { value: "restock", label: "Restock" },
  { value: "repair", label: "Repair" },
  { value: "return_to_vendor", label: "Return to Vendor" },
  { value: "scrap", label: "Scrap" },
];

// ── Component ─────────────────────────────────────────────

export function RmaDetail({
  rma,
  warrantyClaims,
}: {
  rma: RmaData;
  warrantyClaims: WarrantyClaim[];
}) {
  const router = useRouter();
  const trpc = useTRPC();
  const status = rma.status as RmaStatusType;

  // Status transition dialog
  const [transitionTarget, setTransitionTarget] = useState<RmaStatusType | null>(null);
  const [transitionNotes, setTransitionNotes] = useState("");

  const updateStatus = useMutation(
    trpc.rma.updateStatus.mutationOptions({
      onSuccess: () => {
        setTransitionTarget(null);
        setTransitionNotes("");
        router.refresh();
      },
    }),
  );

  // Disposition assignment
  const assignDisposition = useMutation(
    trpc.rma.assignDisposition.mutationOptions({
      onSuccess: () => router.refresh(),
    }),
  );

  const transitions = getAvailableTransitions(status).filter(
    (t) => t !== RmaStatus.CANCELLED,
  );

  // Financial summary
  const expectedCredits = warrantyClaims.reduce(
    (sum, c) => sum + parseFloat(c.expectedCreditAmount ?? "0"),
    0,
  );
  const receivedCredits = warrantyClaims.reduce(
    (sum, c) => sum + parseFloat(c.actualCreditAmount ?? "0"),
    0,
  );

  // Extract rejection/cancellation reason
  const resolutionEntry = rma.activity.find(
    (e) =>
      e.action === "status_changed" &&
      typeof e.metadata?.newStatus === "string" &&
      (e.metadata.newStatus === "rejected" || e.metadata.newStatus === "cancelled"),
  );
  const resolutionNotes =
    typeof resolutionEntry?.metadata?.notes === "string"
      ? resolutionEntry.metadata.notes
      : null;

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mb-4">
        <Link href="/rmas" className="text-sm text-gray-500 hover:text-gray-700">
          RMAs
        </Link>
        <span className="mx-2 text-gray-300">/</span>
        <span className="text-sm font-medium text-gray-900">{rma.rmaNumber}</span>
      </div>

      {/* Rejection/cancellation banner */}
      {(status === RmaStatus.REJECTED || status === RmaStatus.CANCELLED) && (
        <div
          className={`mb-4 rounded-xl border px-5 py-4 ${
            status === RmaStatus.REJECTED
              ? "border-red-200 bg-red-50"
              : "border-gray-200 bg-gray-50"
          }`}
        >
          <div className="flex items-start gap-3">
            <svg
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                status === RmaStatus.REJECTED ? "text-red-500" : "text-gray-400"
              }`}
              fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <div>
              <p className={`text-sm font-medium ${status === RmaStatus.REJECTED ? "text-red-800" : "text-gray-700"}`}>
                This return has been {getStatusLabel(status).toLowerCase()}.
              </p>
              {resolutionNotes && (
                <p className={`mt-1 text-sm ${status === RmaStatus.REJECTED ? "text-red-700" : "text-gray-600"}`}>
                  <span className="font-medium">Reason:</span> {resolutionNotes}
                </p>
              )}
              {resolutionEntry && (
                <p className="mt-1 text-xs text-gray-500">
                  By {resolutionEntry.performedByName ?? "System"} on{" "}
                  {new Date(resolutionEntry.createdAt).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Header ────────────────────────────────────────── */}
      <div className="flex items-start justify-between rounded-xl border border-gray-200 bg-white px-6 py-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-gray-900">{rma.rmaNumber}</h1>
            <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${getStatusColor(status)}`}>
              {getStatusLabel(status)}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-4 text-sm text-gray-500">
            <span>{rma.customer?.name ?? rma.customer?.email}</span>
            <span className="text-gray-300">|</span>
            <span>Created {new Date(rma.createdAt).toLocaleDateString()}</span>
            {rma.submittedAt && (
              <>
                <span className="text-gray-300">|</span>
                <span>Submitted {new Date(rma.submittedAt).toLocaleDateString()}</span>
              </>
            )}
            {rma.resolvedAt && (
              <>
                <span className="text-gray-300">|</span>
                <span>Resolved {new Date(rma.resolvedAt).toLocaleDateString()}</span>
              </>
            )}
          </div>
        </div>

        {/* Action buttons */}
        {!isTerminal(status) && (
          <div className="flex items-center gap-2">
            {transitions.map((t) => (
              <button
                key={t}
                onClick={() => setTransitionTarget(t)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  ACTION_STYLES[t] ??
                  "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                {ACTION_LABELS[t] ?? getStatusLabel(t)}
              </button>
            ))}
            {isCancellable(status) && (
              <button
                onClick={() => setTransitionTarget(RmaStatus.CANCELLED)}
                className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Transition confirmation dialog ────────────────── */}
      {transitionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900">
              {ACTION_LABELS[transitionTarget] ?? `Move to ${getStatusLabel(transitionTarget)}`}?
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              This will change the status from{" "}
              <span className="font-medium">{getStatusLabel(status)}</span> to{" "}
              <span className="font-medium">{getStatusLabel(transitionTarget)}</span>.
            </p>
            <textarea
              value={transitionNotes}
              onChange={(e) => setTransitionNotes(e.target.value)}
              placeholder="Add a note (optional)..."
              rows={3}
              className="mt-4 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
            />
            {updateStatus.error && (
              <p className="mt-2 text-sm text-red-600">{updateStatus.error.message}</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => {
                  setTransitionTarget(null);
                  setTransitionNotes("");
                }}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                disabled={updateStatus.isPending}
                onClick={() =>
                  updateStatus.mutate({
                    rmaId: rma.id,
                    newStatus: transitionTarget,
                    notes: transitionNotes || undefined,
                  })
                }
                className={`rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                  transitionTarget === RmaStatus.REJECTED || transitionTarget === RmaStatus.CANCELLED
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {updateStatus.isPending ? "Updating..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ── Left column: Items + Warranty + Activity ─────── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Items */}
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-gray-900">
                Items ({rma.items.length})
              </h2>
            </div>
            <div className="divide-y divide-gray-50">
              {rma.items.map((item) => {
                const linkedClaim = warrantyClaims.find(
                  (c) => c.rmaItemId === item.id,
                );
                return (
                  <div key={item.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-gray-900">
                            {item.productName}
                          </p>
                          {item.imageUrls && item.imageUrls.length > 0 && (
                            <>
                              <span className="text-xs text-gray-400">
                                {item.imageUrls.length} photo{item.imageUrls.length === 1 ? "" : "s"}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                                </svg>
                                AI-Verified
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {item.productSku} — {item.manufacturerName}
                          {item.serialNumber && ` — S/N: ${item.serialNumber}`}
                          {item.orderNumber && ` — Order: ${item.orderNumber}`}
                        </p>
                        <div className="mt-1.5 flex items-center gap-3">
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
                            Qty: {item.quantity}
                          </span>
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
                            {REASON_LABELS[item.reason as RmaItemReason] ?? item.reason}
                          </span>
                        </div>
                        {item.reasonDetail && (
                          <p className="mt-2 text-sm text-gray-600">{item.reasonDetail}</p>
                        )}
                        {linkedClaim && (
                          <div className="mt-2 flex items-center gap-2 rounded-md bg-blue-50 px-2.5 py-1.5">
                            <svg className="h-3.5 w-3.5 text-blue-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                            </svg>
                            <span className="text-xs text-blue-700">
                              Warranty claim {linkedClaim.claimNumber} — {WARRANTY_CLAIM_STATUS_LABELS[linkedClaim.status as WarrantyClaimStatus] ?? linkedClaim.status}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Disposition */}
                      <div className="shrink-0 text-right">
                        {item.disposition ? (
                          <div>
                            <span className="inline-flex items-center rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                              {DISPOSITION_LABELS[item.disposition as Disposition] ?? item.disposition}
                            </span>
                            {item.dispositionAssignedAt && (
                              <p className="mt-1 text-[10px] text-gray-400">
                                {new Date(item.dispositionAssignedAt).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        ) : !isTerminal(status) ? (
                          <div>
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (!e.target.value) return;
                                assignDisposition.mutate({
                                  rmaItemId: item.id,
                                  disposition: e.target.value as Disposition,
                                });
                              }}
                              disabled={assignDisposition.isPending}
                              className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-blue-500"
                            >
                              <option value="">Assign...</option>
                              {DISPOSITION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                  {opt.value === "return_to_vendor" &&
                                    item.reason === "warranty_claim"
                                    ? " + auto-claim"
                                    : ""}
                                </option>
                              ))}
                            </select>
                            {item.reason === "warranty_claim" && (
                              <p className="mt-1 text-[10px] text-amber-600">
                                &quot;Return to Vendor&quot; will create a warranty claim
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">--</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Warranty Claims */}
          {warrantyClaims.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white">
              <div className="border-b border-gray-100 px-5 py-3">
                <h2 className="text-sm font-semibold text-gray-900">
                  Warranty Claims ({warrantyClaims.length})
                </h2>
              </div>
              <div className="divide-y divide-gray-50">
                {warrantyClaims.map((claim) => (
                  <div key={claim.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {claim.claimNumber}
                      </p>
                      <p className="text-xs text-gray-500">
                        {claim.manufacturerName} — {claim.productName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        {claim.expectedCreditAmount && (
                          <p className="text-sm font-medium text-gray-900">
                            ${parseFloat(claim.expectedCreditAmount).toLocaleString()}
                          </p>
                        )}
                        {claim.actualCreditAmount && (
                          <p className="text-xs text-green-600">
                            Received: ${parseFloat(claim.actualCreditAmount).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
                        {WARRANTY_CLAIM_STATUS_LABELS[claim.status as WarrantyClaimStatus] ?? claim.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Activity Timeline */}
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-gray-900">Activity Timeline</h2>
            </div>
            <div className="px-5 py-4">
              {rma.activity.length === 0 ? (
                <p className="text-sm text-gray-400">No activity yet.</p>
              ) : (
                <div className="relative">
                  {/* Vertical line */}
                  <div className="absolute left-[9px] top-2 bottom-2 w-px bg-gray-200" />
                  <div className="space-y-5">
                    {rma.activity.map((entry, i) => (
                      <div key={entry.id} className="relative flex gap-4">
                        <div
                          className={`relative z-10 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                            i === 0 ? "bg-blue-600" : "bg-gray-200"
                          }`}
                        >
                          <div className={`h-1.5 w-1.5 rounded-full ${i === 0 ? "bg-white" : "bg-gray-500"}`} />
                        </div>
                        <div className="min-w-0 flex-1 pb-1">
                          <p className="text-sm text-gray-900">
                            <span className="font-medium">
                              {entry.performedByName ?? "System"}
                            </span>{" "}
                            <span className="text-gray-600">
                              {formatAction(entry.action, entry.metadata)}
                            </span>
                          </p>
                          {typeof entry.metadata?.notes === "string" && (
                            <p className="mt-1 rounded bg-gray-50 px-2.5 py-1.5 text-xs text-gray-600">
                              {entry.metadata.notes}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-gray-400">
                            {new Date(entry.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Right column: Financial Summary + Notes ─────── */}
        <div className="space-y-6">
          {/* Financial Summary */}
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-gray-900">Financial Summary</h2>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Items</span>
                <span className="text-sm font-medium text-gray-900">
                  {rma.items.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Warranty claims</span>
                <span className="text-sm font-medium text-gray-900">
                  {warrantyClaims.length}
                </span>
              </div>
              {expectedCredits > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Expected credits</span>
                  <span className="text-sm font-medium text-emerald-600">
                    ${expectedCredits.toLocaleString()}
                  </span>
                </div>
              )}
              {receivedCredits > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Received credits</span>
                  <span className="text-sm font-medium text-green-600">
                    ${receivedCredits.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="border-t border-gray-100 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Disposition breakdown</span>
                </div>
                {(() => {
                  const dispositions = rma.items.reduce<Record<string, number>>(
                    (acc, item) => {
                      const d = item.disposition ?? "unassigned";
                      acc[d] = (acc[d] ?? 0) + 1;
                      return acc;
                    },
                    {},
                  );
                  return (
                    <div className="mt-2 space-y-1">
                      {Object.entries(dispositions).map(([d, count]) => (
                        <div key={d} className="flex items-center justify-between">
                          <span className="text-xs text-gray-500">
                            {d === "unassigned"
                              ? "Unassigned"
                              : DISPOSITION_LABELS[d as Disposition] ?? d}
                          </span>
                          <span className="text-xs font-medium text-gray-700">{count}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Customer Info */}
          <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
            <h2 className="text-sm font-semibold text-gray-900">Customer</h2>
            <div className="mt-2">
              <p className="text-sm text-gray-900">{rma.customer?.name}</p>
              <p className="text-xs text-gray-500">{rma.customer?.email}</p>
            </div>
          </div>

          {/* Notes */}
          {rma.notes && (
            <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
              <h2 className="text-sm font-semibold text-gray-900">Notes</h2>
              <p className="mt-2 text-sm text-gray-600">{rma.notes}</p>
            </div>
          )}

          {/* Quick info */}
          <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
            <h2 className="text-sm font-semibold text-gray-900">Details</h2>
            <dl className="mt-2 space-y-2">
              <div className="flex justify-between">
                <dt className="text-xs text-gray-500">RMA ID</dt>
                <dd className="text-xs font-mono text-gray-600">{rma.id.slice(0, 8)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-xs text-gray-500">Created</dt>
                <dd className="text-xs text-gray-600">
                  {new Date(rma.createdAt).toLocaleString()}
                </dd>
              </div>
              {rma.submittedAt && (
                <div className="flex justify-between">
                  <dt className="text-xs text-gray-500">Submitted</dt>
                  <dd className="text-xs text-gray-600">
                    {new Date(rma.submittedAt).toLocaleString()}
                  </dd>
                </div>
              )}
              {rma.resolvedAt && (
                <div className="flex justify-between">
                  <dt className="text-xs text-gray-500">Resolved</dt>
                  <dd className="text-xs text-gray-600">
                    {new Date(rma.resolvedAt).toLocaleString()}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────

function formatAction(action: string, metadata: Record<string, unknown> | null): string {
  if (action === "created") return "created this return";
  if (action === "status_changed" && typeof metadata?.newStatus === "string") {
    const from = typeof metadata.oldStatus === "string" ? getStatusLabel(metadata.oldStatus as RmaStatusType) : "";
    const to = getStatusLabel(metadata.newStatus as RmaStatusType);
    return from ? `changed status from ${from} to ${to}` : `changed status to ${to}`;
  }
  if (action === "disposition_assigned" && typeof metadata?.productName === "string") {
    const disp = typeof metadata.disposition === "string"
      ? DISPOSITION_LABELS[metadata.disposition as Disposition] ?? metadata.disposition
      : "a disposition";
    return `assigned ${disp} to ${metadata.productName}`;
  }
  return action.replace(/_/g, " ");
}
