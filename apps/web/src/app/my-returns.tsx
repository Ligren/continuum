"use client";

import { useRef, useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/components/toast";
import { getStatusLabel, type RmaStatus as RmaStatusType } from "@continuum/shared";

export function MyReturns({
  userId,
  userName,
}: {
  userId: string;
  userName: string | null;
}) {
  const trpc = useTRPC();
  const { addToast } = useToast();
  const prevStatusesRef = useRef<Map<string, string>>(new Map());
  const initializedRef = useRef(false);

  const { data: listData, isLoading } = useQuery({
    ...trpc.rma.list.queryOptions({ page: 1, limit: 50 }),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

  const rmas = listData?.data ?? [];
  const total = listData?.total ?? 0;

  // Detect status changes across all RMAs
  useEffect(() => {
    if (!listData) return;

    // Skip toast on first load
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevStatusesRef.current = new Map(rmas.map((r) => [r.id, r.status]));
      return;
    }

    const prev = prevStatusesRef.current;
    for (const rma of rmas) {
      const oldStatus = prev.get(rma.id);
      if (oldStatus && oldStatus !== rma.status) {
        const label = getStatusLabel(rma.status as RmaStatusType);
        addToast(
          `${rma.rmaNumber} updated to ${label}`,
          rma.status === "approved" || rma.status === "completed"
            ? "success"
            : rma.status === "rejected"
              ? "warning"
              : "info",
        );
      }
    }
    prevStatusesRef.current = new Map(rmas.map((r) => [r.id, r.status]));
  }, [listData, rmas, addToast]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-[72px] animate-pulse rounded-xl border border-gray-200 bg-white"
          />
        ))}
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">My Returns</h1>
          <p className="mt-1 text-sm text-gray-500">
            {total === 0
              ? "You haven't submitted any returns yet."
              : `${total} return${total === 1 ? "" : "s"} total`}
          </p>
        </div>
        <Link
          href="/returns/new"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition-colors"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 4.5v15m7.5-7.5h-15"
            />
          </svg>
          Start New Return
        </Link>
      </div>

      {/* Returns list */}
      {rmas.length === 0 ? (
        <EmptyState
          title="No returns yet"
          description="When you need to return a product, start a new return request and we'll guide you through the process."
          actionLabel="Start New Return"
          actionHref="/returns/new"
        />
      ) : (
        <div className="space-y-3">
          {rmas.map((rma) => (
            <Link
              key={rma.id}
              href={`/track/${rma.rmaNumber}`}
              className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-6 py-4 transition-shadow hover:shadow-md"
            >
              <div className="flex items-center gap-6">
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    {rma.rmaNumber}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {rma.submittedAt
                      ? `Submitted ${new Date(rma.submittedAt).toLocaleDateString()}`
                      : `Created ${new Date(rma.createdAt).toLocaleDateString()}`}
                  </p>
                </div>
                <StatusBadge status={rma.status as RmaStatusType} />
              </div>

              <div className="flex items-center gap-6">
                <span className="text-xs text-gray-500">
                  {rma.itemCount} item{rma.itemCount === 1 ? "" : "s"}
                </span>
                <svg
                  className="h-4 w-4 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8.25 4.5l7.5 7.5-7.5 7.5"
                  />
                </svg>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
