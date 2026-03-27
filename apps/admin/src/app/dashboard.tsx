"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { getStatusLabel, type RmaStatus } from "@continuum/shared";

interface RmaStats {
  byStatus: Record<string, number>;
  avgResolutionDays: number | null;
  itemsThisMonth: number;
}

interface WarrantyStats {
  pendingCount: number;
  totalExpectedCredits: string;
  totalReceivedCredits: string;
}

interface CreditSummary {
  byStatus: { status: string; total: string | null; count: number }[];
  byManufacturer: {
    manufacturerId: string;
    manufacturerName: string;
    manufacturerCode: string;
    total: string | null;
    count: number;
  }[];
}

interface RmaRow {
  id: string;
  rmaNumber: string;
  status: string;
  notes: string | null;
  submittedAt: Date | null;
  createdAt: Date;
  customerName: string | null;
  customerEmail: string;
  itemCount: number;
}

export function Dashboard({
  rmaStats,
  warrantyStats,
  creditSummary,
  recentRmas,
  pendingRmas,
}: {
  rmaStats: RmaStats;
  warrantyStats: WarrantyStats;
  creditSummary: CreditSummary;
  recentRmas: RmaRow[];
  pendingRmas: RmaRow[];
}) {
  const openRmaCount = Object.entries(rmaStats.byStatus)
    .filter(
      ([s]) =>
        !["completed", "rejected", "cancelled"].includes(s),
    )
    .reduce((sum, [, c]) => sum + c, 0);

  const expectedCreditsTotal = creditSummary.byStatus
    .filter((s) => s.status === "expected" || s.status === "confirmed")
    .reduce((sum, s) => sum + parseFloat(s.total ?? "0"), 0);

  // Build status chart data
  const statusOrder = [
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
  ];
  const maxCount = Math.max(
    ...statusOrder.map((s) => rmaStats.byStatus[s] ?? 0),
    1,
  );

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900">Overview</h1>
      <p className="mt-1 text-sm text-gray-500">
        Return management at a glance.
      </p>

      {/* KPI cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Open RMAs"
          value={String(openRmaCount)}
          sub={`${rmaStats.itemsThisMonth} items this month`}
        />
        <KpiCard
          label="Pending Claims"
          value={String(warrantyStats.pendingCount)}
          sub={`$${parseFloat(warrantyStats.totalExpectedCredits).toLocaleString()} expected`}
        />
        <KpiCard
          label="Expected Credits"
          value={`$${expectedCreditsTotal.toLocaleString()}`}
          sub={`$${parseFloat(warrantyStats.totalReceivedCredits).toLocaleString()} received`}
        />
        <KpiCard
          label="Avg Resolution"
          value={
            rmaStats.avgResolutionDays != null
              ? `${rmaStats.avgResolutionDays}d`
              : "--"
          }
          sub="submission to close"
        />
      </div>

      {/* Two columns */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent RMAs */}
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-gray-900">
              Recent RMAs
            </h2>
            <Link
              href="/rmas"
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              View all
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {recentRmas.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-gray-400">
                No RMAs yet.
              </p>
            ) : (
              recentRmas.map((rma) => (
                <Link
                  key={rma.id}
                  href={`/rmas/${rma.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">
                        {rma.rmaNumber}
                      </span>
                      <StatusBadge status={rma.status as RmaStatus} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {rma.customerName ?? rma.customerEmail} — {rma.itemCount}{" "}
                      item{rma.itemCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-gray-400">
                    {new Date(rma.createdAt).toLocaleDateString()}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Pending Actions */}
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-gray-900">
              Pending Actions
            </h2>
          </div>
          <div className="divide-y divide-gray-50">
            {pendingRmas.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-gray-400">
                No items need attention.
              </p>
            ) : (
              pendingRmas.map((rma) => (
                <Link
                  key={rma.id}
                  href={`/rmas/${rma.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">
                        {rma.rmaNumber}
                      </span>
                      <StatusBadge status={rma.status as RmaStatus} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {rma.customerName ?? rma.customerEmail}
                    </p>
                  </div>
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                    Needs review
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Status distribution bar chart */}
      <div className="mt-8 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-gray-900">
          RMAs by Status
        </h2>
        <div className="mt-4 space-y-2">
          {statusOrder.map((status) => {
            const count = rmaStats.byStatus[status] ?? 0;
            const pct = (count / maxCount) * 100;
            return (
              <div key={status} className="flex items-center gap-3">
                <span className="w-32 shrink-0 text-right text-xs text-gray-500">
                  {getStatusLabel(status as RmaStatus)}
                </span>
                <div className="flex-1">
                  <div className="h-5 rounded-md bg-gray-100">
                    {count > 0 && (
                      <div
                        className="flex h-5 items-center rounded-md bg-blue-500 px-2 text-[10px] font-medium text-white transition-all"
                        style={{ width: `${Math.max(pct, 8)}%` }}
                      >
                        {count}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p>
      <p className="mt-1 text-xs text-gray-400">{sub}</p>
    </div>
  );
}
