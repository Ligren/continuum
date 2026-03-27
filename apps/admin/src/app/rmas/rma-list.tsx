"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/status-badge";
import { getStatusLabel, RmaStatus, type RmaStatus as RmaStatusType } from "@continuum/shared";

const ALL_STATUSES: RmaStatusType[] = Object.values(RmaStatus);

interface RmaRow {
  id: string;
  rmaNumber: string;
  status: string;
  notes: string | null;
  submittedAt: Date | null;
  resolvedAt: Date | null;
  createdAt: Date;
  customerName: string | null;
  customerEmail: string;
  itemCount: number;
}

function daysSince(date: Date | string | null): number | null {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}

export function RmaList({
  initialData,
  currentStatus,
  currentPage,
}: {
  initialData: { data: RmaRow[]; total: number; totalPages: number };
  currentStatus: string | undefined;
  currentPage: number;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");

  const { data: rmas, total, totalPages } = initialData;

  // Client-side search filter (on top of server-side status filter)
  const filtered = search
    ? rmas.filter(
        (r) =>
          r.rmaNumber.toLowerCase().includes(search.toLowerCase()) ||
          (r.customerName ?? r.customerEmail)
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
    : rmas;

  function navigate(params: Record<string, string | undefined>) {
    const sp = new URLSearchParams();
    if (params.status) sp.set("status", params.status);
    if (params.page && params.page !== "1") sp.set("page", params.page);
    const qs = sp.toString();
    router.push(`/rmas${qs ? `?${qs}` : ""}`);
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">RMAs</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {total} return{total === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-1.5">
          <svg
            className="h-4 w-4 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
            />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search RMA # or customer..."
            className="w-52 border-0 bg-transparent text-sm outline-none placeholder-gray-400"
          />
        </div>

        {/* Status filter */}
        <select
          value={currentStatus ?? ""}
          onChange={(e) =>
            navigate({
              status: e.target.value || undefined,
              page: "1",
            })
          }
          className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 outline-none"
        >
          <option value="">All statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {getStatusLabel(s)}
            </option>
          ))}
        </select>

        {currentStatus && (
          <button
            onClick={() => navigate({ status: undefined, page: "1" })}
            className="text-xs text-gray-500 hover:text-gray-700"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-100">
          <thead>
            <tr className="bg-gray-50">
              <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">
                RMA #
              </th>
              <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">
                Customer
              </th>
              <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">
                Items
              </th>
              <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">
                Status
              </th>
              <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">
                Submitted
              </th>
              <th className="px-5 py-2.5 text-left text-xs font-medium text-gray-500">
                Age
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-12 text-center text-sm text-gray-400"
                >
                  No RMAs found.
                </td>
              </tr>
            ) : (
              filtered.map((rma) => {
                const age = daysSince(rma.submittedAt);
                return (
                  <tr
                    key={rma.id}
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => router.push(`/rmas/${rma.id}`)}
                  >
                    <td className="px-5 py-3">
                      <span className="text-sm font-medium text-blue-600">
                        {rma.rmaNumber}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-700">
                      {rma.customerName ?? rma.customerEmail}
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-500">
                      {rma.itemCount}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={rma.status as RmaStatusType} />
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-500">
                      {rma.submittedAt
                        ? new Date(rma.submittedAt).toLocaleDateString()
                        : "--"}
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-500">
                      {age != null ? (
                        <span
                          className={
                            age > 14
                              ? "font-medium text-red-600"
                              : age > 7
                                ? "text-amber-600"
                                : "text-gray-500"
                          }
                        >
                          {age}d
                        </span>
                      ) : (
                        "--"
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs text-gray-500">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              disabled={currentPage <= 1}
              onClick={() =>
                navigate({
                  status: currentStatus,
                  page: String(currentPage - 1),
                })
              }
              className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={currentPage >= totalPages}
              onClick={() =>
                navigate({
                  status: currentStatus,
                  page: String(currentPage + 1),
                })
              }
              className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
