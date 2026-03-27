"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";
import {
  CREDIT_TYPE_LABELS,
  CREDIT_STATUS_LABELS,
  VendorCreditStatus,
  type CreditType,
  type VendorCreditStatus as VCSType,
} from "@continuum/shared";

// ── Status colors ─────────────────────────────────────────

const CREDIT_STATUS_COLORS: Record<string, string> = {
  expected: "bg-amber-100 text-amber-700",
  confirmed: "bg-blue-100 text-blue-700",
  received: "bg-green-100 text-green-700",
  applied: "bg-emerald-100 text-emerald-800",
  disputed: "bg-red-100 text-red-700",
};

// ── Types ─────────────────────────────────────────────────

interface Credit {
  id: string;
  creditType: string;
  amount: string;
  status: string;
  invoiceRef: string | null;
  dueDate: string | null;
  receivedAt: Date | null;
  createdAt: Date;
  manufacturerName: string;
  manufacturerCode: string;
  claimNumber: string | null;
}

interface Summary {
  byStatus: { status: string; total: string | null; count: number }[];
  byManufacturer: {
    manufacturerId: string;
    manufacturerName: string;
    manufacturerCode: string;
    total: string | null;
    count: number;
  }[];
}

// ── Component ─────────────────────────────────────────────

export function VendorCreditsPage({
  initialData,
  summary,
}: {
  initialData: { data: Credit[]; total: number };
  summary: Summary;
}) {
  const router = useRouter();
  const trpc = useTRPC();
  const { data: credits } = initialData;

  const [mfgFilter, setMfgFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editCredit, setEditCredit] = useState<Credit | null>(null);
  const [editStatus, setEditStatus] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editInvoice, setEditInvoice] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const updateCredit = useMutation(
    trpc.credit.update.mutationOptions({
      onSuccess: () => {
        setEditCredit(null);
        router.refresh();
      },
    }),
  );

  // Compute financial summary
  const getTotal = (status: string) =>
    parseFloat(
      summary.byStatus.find((s) => s.status === status)?.total ?? "0",
    );
  const totalExpected = getTotal("expected");
  const totalConfirmed = getTotal("confirmed");
  const totalReceived = getTotal("received");
  const totalApplied = getTotal("applied");
  const outstanding = totalExpected + totalConfirmed;

  // Filtering
  const manufacturers = [...new Set(credits.map((c) => c.manufacturerName))];
  const filtered = credits.filter((c) => {
    if (mfgFilter && c.manufacturerName !== mfgFilter) return false;
    if (statusFilter && c.status !== statusFilter) return false;
    return true;
  });

  // Group by manufacturer for subtotals
  const mfgTotals = new Map<string, number>();
  for (const c of filtered) {
    mfgTotals.set(
      c.manufacturerName,
      (mfgTotals.get(c.manufacturerName) ?? 0) + parseFloat(c.amount),
    );
  }

  function openEdit(credit: Credit) {
    setEditCredit(credit);
    setEditStatus(credit.status);
    setEditAmount(credit.amount);
    setEditInvoice(credit.invoiceRef ?? "");
    setEditNotes("");
  }

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900">Vendor Credits</h1>
      <p className="mt-0.5 text-sm text-gray-500">
        Financial reconciliation — what vendors owe and what&apos;s been received.
      </p>

      {/* KPI cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Expected" amount={totalExpected} color="border-amber-200 bg-amber-50" textColor="text-amber-700" />
        <KpiCard label="Confirmed" amount={totalConfirmed} color="border-blue-200 bg-blue-50" textColor="text-blue-700" />
        <KpiCard label="Received" amount={totalReceived + totalApplied} color="border-green-200 bg-green-50" textColor="text-green-700" />
        <KpiCard label="Outstanding" amount={outstanding} color="border-gray-200 bg-white" textColor={outstanding > 0 ? "text-red-600" : "text-gray-900"} />
      </div>

      {/* Manufacturer breakdown */}
      {summary.byManufacturer.length > 1 && (
        <div className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">By Manufacturer</h2>
          <div className="mt-3 flex flex-wrap gap-4">
            {summary.byManufacturer.map((m) => (
              <button
                key={m.manufacturerId}
                onClick={() => setMfgFilter(mfgFilter === m.manufacturerName ? "" : m.manufacturerName)}
                className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                  mfgFilter === m.manufacturerName
                    ? "border-blue-300 bg-blue-50"
                    : "border-gray-200 hover:bg-gray-50"
                }`}
              >
                <p className="text-sm font-medium text-gray-900">{m.manufacturerName}</p>
                <p className="text-xs text-gray-500">
                  {m.count} credits — ${parseFloat(m.total ?? "0").toLocaleString()}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="mt-4 flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 outline-none"
        >
          <option value="">All statuses</option>
          {Object.entries(CREDIT_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        {(statusFilter || mfgFilter) && (
          <button onClick={() => { setStatusFilter(""); setMfgFilter(""); }} className="text-xs text-gray-500 hover:text-gray-700">
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-100">
          <thead>
            <tr className="bg-gray-50">
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Manufacturer</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Type</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Claim</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Status</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Due Date</th>
              <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">Invoice</th>
              <th className="px-4 py-2.5 text-right text-xs font-medium text-gray-500">Amount</th>
              <th className="px-4 py-2.5 w-16" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-400">No credits found.</td>
              </tr>
            ) : (
              filtered.map((credit) => {
                const isOverdue =
                  credit.dueDate &&
                  credit.status !== "received" &&
                  credit.status !== "applied" &&
                  new Date(credit.dueDate) < new Date();
                return (
                  <tr key={credit.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-900">{credit.manufacturerName}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {CREDIT_TYPE_LABELS[credit.creditType as CreditType] ?? credit.creditType}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{credit.claimNumber ?? "--"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${CREDIT_STATUS_COLORS[credit.status] ?? "bg-gray-100 text-gray-700"}`}>
                        {CREDIT_STATUS_LABELS[credit.status as VCSType] ?? credit.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {credit.dueDate ? (
                        <span className={isOverdue ? "font-medium text-red-600" : "text-gray-500"}>
                          {new Date(credit.dueDate).toLocaleDateString()}
                          {isOverdue && " (overdue)"}
                        </span>
                      ) : (
                        <span className="text-gray-400">--</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500 font-mono">
                      {credit.invoiceRef ?? "--"}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-medium text-gray-900">
                      ${parseFloat(credit.amount).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openEdit(credit)}
                        className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {/* Manufacturer subtotals row */}
          {mfgFilter && mfgTotals.size === 1 && (
            <tfoot>
              <tr className="bg-gray-50">
                <td colSpan={6} className="px-4 py-2.5 text-right text-xs font-medium text-gray-500">
                  Total for {mfgFilter}
                </td>
                <td className="px-4 py-2.5 text-right text-sm font-semibold text-gray-900">
                  ${[...mfgTotals.values()][0]?.toLocaleString()}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* ── Edit dialog ────────────────────────────────────── */}
      {editCredit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900">
              Edit Credit — {editCredit.manufacturerName}
            </h3>
            <p className="mt-0.5 text-sm text-gray-500">
              {editCredit.claimNumber ?? CREDIT_TYPE_LABELS[editCredit.creditType as CreditType]}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                >
                  {Object.entries(CREDIT_STATUS_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">Amount</label>
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-sm text-gray-500">$</span>
                  <input
                    type="text"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">Invoice Reference</label>
                <input
                  type="text"
                  value={editInvoice}
                  onChange={(e) => setEditInvoice(e.target.value)}
                  placeholder="e.g., INV-2025-0042"
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">Notes</label>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={2}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {updateCredit.error && (
              <p className="mt-2 text-sm text-red-600">{updateCredit.error.message}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setEditCredit(null)}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                disabled={updateCredit.isPending}
                onClick={() =>
                  updateCredit.mutate({
                    creditId: editCredit.id,
                    status: editStatus !== editCredit.status ? (editStatus as VCSType) : undefined,
                    amount: editAmount !== editCredit.amount ? editAmount : undefined,
                    invoiceRef: editInvoice !== (editCredit.invoiceRef ?? "") ? editInvoice : undefined,
                    notes: editNotes || undefined,
                  })
                }
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {updateCredit.isPending ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  amount,
  color,
  textColor,
}: {
  label: string;
  amount: number;
  color: string;
  textColor: string;
}) {
  return (
    <div className={`rounded-xl border px-5 py-4 ${color}`}>
      <p className="text-xs font-medium text-gray-600">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${textColor}`}>
        ${amount.toLocaleString()}
      </p>
    </div>
  );
}
