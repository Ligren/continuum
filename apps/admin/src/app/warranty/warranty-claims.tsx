"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";
import {
  WarrantyClaimStatus,
  WARRANTY_CLAIM_STATUS_LABELS,
  type WarrantyClaimStatus as WCStatus,
} from "@continuum/shared";

// ── Status badge colors ───────────────────────────────────

const WC_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  submitted_to_vendor: "bg-blue-100 text-blue-700",
  vendor_approved: "bg-emerald-100 text-emerald-700",
  vendor_denied: "bg-red-100 text-red-700",
  credit_received: "bg-green-100 text-green-800",
};

// ── Transition map for action buttons ─────────────────────

const WC_TRANSITIONS: Record<string, { target: WCStatus; label: string; style: string }[]> = {
  pending: [
    { target: WarrantyClaimStatus.SUBMITTED_TO_VENDOR, label: "Submit to Vendor", style: "bg-blue-600 text-white hover:bg-blue-700" },
  ],
  submitted_to_vendor: [
    { target: WarrantyClaimStatus.VENDOR_APPROVED, label: "Vendor Approved", style: "bg-emerald-600 text-white hover:bg-emerald-700" },
    { target: WarrantyClaimStatus.VENDOR_DENIED, label: "Vendor Denied", style: "bg-red-600 text-white hover:bg-red-700" },
  ],
  vendor_approved: [
    { target: WarrantyClaimStatus.CREDIT_RECEIVED, label: "Credit Received", style: "bg-green-600 text-white hover:bg-green-700" },
  ],
  vendor_denied: [],
  credit_received: [],
};

// ── Types ─────────────────────────────────────────────────

interface Claim {
  id: string;
  claimNumber: string;
  status: string;
  vendorClaimRef: string | null;
  expectedCreditAmount: string | null;
  actualCreditAmount: string | null;
  submittedAt: Date | null;
  resolvedAt: Date | null;
  createdAt: Date;
  manufacturerName: string;
  manufacturerCode: string;
  rmaNumber: string;
  productName: string;
  productSku: string;
}

interface Stats {
  pendingCount: number;
  totalExpectedCredits: string;
  totalReceivedCredits: string;
}

// ── Component ─────────────────────────────────────────────

export function WarrantyClaimsPage({
  initialData,
  stats,
}: {
  initialData: { data: Claim[]; total: number };
  stats: Stats;
}) {
  const router = useRouter();
  const trpc = useTRPC();
  const { data: claims, total } = initialData;

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [mfgFilter, setMfgFilter] = useState<string>("");

  // Action dialog state
  const [actionClaim, setActionClaim] = useState<{ claim: Claim; target: WCStatus } | null>(null);
  const [actionRef, setActionRef] = useState("");
  const [actionAmount, setActionAmount] = useState("");
  const [actionNotes, setActionNotes] = useState("");

  const updateStatus = useMutation(
    trpc.warranty.updateStatus.mutationOptions({
      onSuccess: () => {
        setActionClaim(null);
        setActionRef("");
        setActionAmount("");
        setActionNotes("");
        router.refresh();
      },
    }),
  );

  // Client-side filtering
  const manufacturers = [...new Set(claims.map((c) => c.manufacturerName))];
  const filtered = claims.filter((c) => {
    if (statusFilter && c.status !== statusFilter) return false;
    if (mfgFilter && c.manufacturerName !== mfgFilter) return false;
    return true;
  });

  // Compute summary stats by status
  const pendingTotal = claims
    .filter((c) => c.status === "pending")
    .reduce((s, c) => s + parseFloat(c.expectedCreditAmount ?? "0"), 0);
  const submittedTotal = claims
    .filter((c) => c.status === "submitted_to_vendor")
    .reduce((s, c) => s + parseFloat(c.expectedCreditAmount ?? "0"), 0);
  const approvedTotal = claims
    .filter((c) => c.status === "vendor_approved")
    .reduce((s, c) => s + parseFloat(c.expectedCreditAmount ?? "0"), 0);

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900">Warranty Claims</h1>
      <p className="mt-0.5 text-sm text-gray-500">{total} claims total</p>

      {/* Summary cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard label="Pending" value={stats.pendingCount} amount={pendingTotal} color="border-amber-200 bg-amber-50" />
        <SummaryCard
          label="Submitted to Vendor"
          value={claims.filter((c) => c.status === "submitted_to_vendor").length}
          amount={submittedTotal}
          color="border-blue-200 bg-blue-50"
        />
        <SummaryCard
          label="Vendor Approved"
          value={claims.filter((c) => c.status === "vendor_approved").length}
          amount={approvedTotal}
          color="border-emerald-200 bg-emerald-50"
        />
        <SummaryCard
          label="Total Expected"
          value={null}
          amount={parseFloat(stats.totalExpectedCredits)}
          color="border-gray-200 bg-white"
          subText={`$${parseFloat(stats.totalReceivedCredits).toLocaleString()} received`}
        />
      </div>

      {/* Filters */}
      <div className="mt-6 flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 outline-none"
        >
          <option value="">All statuses</option>
          {Object.entries(WARRANTY_CLAIM_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <select
          value={mfgFilter}
          onChange={(e) => setMfgFilter(e.target.value)}
          className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 outline-none"
        >
          <option value="">All manufacturers</option>
          {manufacturers.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        {(statusFilter || mfgFilter) && (
          <button onClick={() => { setStatusFilter(""); setMfgFilter(""); }} className="text-xs text-gray-500 hover:text-gray-700">
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-100">
          <thead>
            <tr className="bg-gray-50">
              <th className="w-8 px-3 py-2.5" />
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Claim #</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Manufacturer</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Product</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">RMA</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Status</th>
              <th className="px-4 py-2.5 text-right text-xs font-medium text-gray-500">Expected</th>
              <th className="px-4 py-2.5 text-right text-xs font-medium text-gray-500">Actual</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-400">No claims found.</td>
              </tr>
            ) : (
              filtered.map((claim) => {
                const expanded = expandedId === claim.id;
                const actions = WC_TRANSITIONS[claim.status] ?? [];
                return (
                  <TableRowGroup key={claim.id}>
                    <tr
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => setExpandedId(expanded ? null : claim.id)}
                    >
                      <td className="px-3 py-3 text-gray-400">
                        <svg
                          className={`h-4 w-4 transition-transform ${expanded ? "rotate-90" : ""}`}
                          fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                        </svg>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{claim.claimNumber}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{claim.manufacturerName}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{claim.productName}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{claim.rmaNumber}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${WC_STATUS_COLORS[claim.status] ?? "bg-gray-100 text-gray-700"}`}>
                          {WARRANTY_CLAIM_STATUS_LABELS[claim.status as WCStatus] ?? claim.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-600">
                        {claim.expectedCreditAmount ? `$${parseFloat(claim.expectedCreditAmount).toLocaleString()}` : "--"}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-gray-600">
                        {claim.actualCreditAmount ? `$${parseFloat(claim.actualCreditAmount).toLocaleString()}` : "--"}
                      </td>
                    </tr>

                    {/* Expanded detail */}
                    {expanded && (
                      <tr>
                        <td colSpan={8} className="bg-gray-50 px-6 py-4">
                          <div className="flex items-start justify-between gap-6">
                            <div className="min-w-0 flex-1">
                              <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                                <div>
                                  <span className="text-xs text-gray-500">Product</span>
                                  <p className="text-gray-900">{claim.productName}</p>
                                  <p className="text-xs text-gray-500">{claim.productSku}</p>
                                </div>
                                <div>
                                  <span className="text-xs text-gray-500">Manufacturer</span>
                                  <p className="text-gray-900">{claim.manufacturerName}</p>
                                  <p className="text-xs text-gray-500">Code: {claim.manufacturerCode}</p>
                                </div>
                                <div>
                                  <span className="text-xs text-gray-500">RMA Reference</span>
                                  <p className="text-gray-900">{claim.rmaNumber}</p>
                                </div>
                                {claim.vendorClaimRef && (
                                  <div>
                                    <span className="text-xs text-gray-500">Vendor Ref</span>
                                    <p className="font-mono text-gray-900">{claim.vendorClaimRef}</p>
                                  </div>
                                )}
                                <div>
                                  <span className="text-xs text-gray-500">Created</span>
                                  <p className="text-gray-900">{new Date(claim.createdAt).toLocaleDateString()}</p>
                                </div>
                                {claim.submittedAt && (
                                  <div>
                                    <span className="text-xs text-gray-500">Submitted to Vendor</span>
                                    <p className="text-gray-900">{new Date(claim.submittedAt).toLocaleDateString()}</p>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Actions */}
                            {actions.length > 0 && (
                              <div className="flex shrink-0 flex-col gap-2">
                                {actions.map((action) => (
                                  <button
                                    key={action.target}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActionClaim({ claim, target: action.target });
                                      if (action.target === WarrantyClaimStatus.CREDIT_RECEIVED) {
                                        setActionAmount(claim.expectedCreditAmount ?? "");
                                      }
                                    }}
                                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${action.style}`}
                                  >
                                    {action.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </TableRowGroup>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Action dialog ──────────────────────────────────── */}
      {actionClaim && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900">
              {WC_TRANSITIONS[actionClaim.claim.status]?.find((a) => a.target === actionClaim.target)?.label}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Claim {actionClaim.claim.claimNumber} — {actionClaim.claim.manufacturerName}
            </p>

            <div className="mt-4 space-y-3">
              {/* Vendor reference (for submit to vendor) */}
              {actionClaim.target === WarrantyClaimStatus.SUBMITTED_TO_VENDOR && (
                <div>
                  <label className="block text-xs font-medium text-gray-700">Vendor Claim Reference</label>
                  <input
                    type="text"
                    value={actionRef}
                    onChange={(e) => setActionRef(e.target.value)}
                    placeholder="e.g., RHM-CLM-2025-12345"
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* Actual credit amount (for credit received) */}
              {actionClaim.target === WarrantyClaimStatus.CREDIT_RECEIVED && (
                <div>
                  <label className="block text-xs font-medium text-gray-700">Actual Credit Amount</label>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="text-sm text-gray-500">$</span>
                    <input
                      type="text"
                      value={actionAmount}
                      onChange={(e) => setActionAmount(e.target.value)}
                      placeholder="0.00"
                      className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  {actionClaim.claim.expectedCreditAmount && (
                    <p className="mt-1 text-xs text-gray-400">
                      Expected: ${parseFloat(actionClaim.claim.expectedCreditAmount).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {/* Vendor ref for approved */}
              {actionClaim.target === WarrantyClaimStatus.VENDOR_APPROVED && (
                <div>
                  <label className="block text-xs font-medium text-gray-700">Vendor Claim Reference (optional)</label>
                  <input
                    type="text"
                    value={actionRef}
                    onChange={(e) => setActionRef(e.target.value)}
                    placeholder="Vendor's reference number"
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700">Notes (optional)</label>
                <textarea
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  rows={2}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {updateStatus.error && (
              <p className="mt-2 text-sm text-red-600">{updateStatus.error.message}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => { setActionClaim(null); setActionRef(""); setActionAmount(""); setActionNotes(""); }}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                disabled={updateStatus.isPending || (actionClaim.target === WarrantyClaimStatus.CREDIT_RECEIVED && !actionAmount)}
                onClick={() =>
                  updateStatus.mutate({
                    claimId: actionClaim.claim.id,
                    newStatus: actionClaim.target,
                    vendorClaimRef: actionRef || undefined,
                    actualCreditAmount: actionAmount || undefined,
                    notes: actionNotes || undefined,
                  })
                }
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {updateStatus.isPending ? "Updating..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────

function TableRowGroup({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function SummaryCard({
  label,
  value,
  amount,
  color,
  subText,
}: {
  label: string;
  value: number | null;
  amount: number;
  color: string;
  subText?: string;
}) {
  return (
    <div className={`rounded-xl border px-4 py-3 ${color}`}>
      <p className="text-xs font-medium text-gray-600">{label}</p>
      <p className="mt-1 text-xl font-semibold text-gray-900">
        {value != null ? value : `$${amount.toLocaleString()}`}
      </p>
      <p className="text-xs text-gray-500">
        {subText ?? (value != null ? `$${amount.toLocaleString()} expected` : "")}
      </p>
    </div>
  );
}
