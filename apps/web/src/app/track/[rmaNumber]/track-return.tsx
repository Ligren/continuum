"use client";

import { useRef, useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";
import { StatusBadge } from "@/components/status-badge";
import { useToast } from "@/components/toast";
import {
  RmaStatus,
  getStatusLabel,
  REASON_LABELS,
  DISPOSITION_LABELS,
  type RmaItemReason,
  type Disposition,
  type RmaStatus as RmaStatusType,
} from "@continuum/shared";

// The happy-path progression for the timeline
const STATUS_STEPS: RmaStatusType[] = [
  RmaStatus.DRAFT,
  RmaStatus.SUBMITTED,
  RmaStatus.UNDER_REVIEW,
  RmaStatus.APPROVED,
  RmaStatus.RECEIVING,
  RmaStatus.INSPECTING,
  RmaStatus.DISPOSITION_ASSIGNED,
  RmaStatus.COMPLETED,
];

export function TrackReturn({
  rmaId,
  rmaNumber,
}: {
  rmaId: string;
  rmaNumber: string;
}) {
  const trpc = useTRPC();
  const { addToast } = useToast();
  const prevStatusRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  // Poll every 5 seconds for updates
  const { data: rma, isLoading } = useQuery({
    ...trpc.rma.getById.queryOptions({ id: rmaId }),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

  // Detect status changes and show toast
  useEffect(() => {
    if (!rma) return;

    // Skip toast on first load
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevStatusRef.current = rma.status;
      return;
    }

    const prevStatus = prevStatusRef.current;
    const newStatus = rma.status;

    if (prevStatus !== newStatus) {
      prevStatusRef.current = newStatus;
      const label = getStatusLabel(newStatus as RmaStatusType);

      if (newStatus === RmaStatus.APPROVED) {
        addToast(
          `Your return ${rma.rmaNumber} has been approved!`,
          "success",
        );
      } else if (newStatus === RmaStatus.REJECTED) {
        addToast(
          `Your return ${rma.rmaNumber} has been rejected.`,
          "warning",
        );
      } else if (newStatus === RmaStatus.COMPLETED) {
        addToast(
          `Your return ${rma.rmaNumber} has been completed!`,
          "success",
        );
      } else {
        addToast(
          `Your return ${rma.rmaNumber} status updated to ${label}.`,
          "info",
        );
      }
    }
  }, [rma, addToast]);

  if (isLoading || !rma) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
        <div className="h-40 animate-pulse rounded-xl border border-gray-200 bg-white" />
        <div className="h-60 animate-pulse rounded-xl border border-gray-200 bg-white" />
      </div>
    );
  }

  const currentStatus = rma.status as RmaStatusType;
  const isTerminal =
    currentStatus === RmaStatus.COMPLETED ||
    currentStatus === RmaStatus.REJECTED ||
    currentStatus === RmaStatus.CANCELLED;

  const currentStepIndex = STATUS_STEPS.indexOf(currentStatus);

  // Extract rejection/cancellation reason from the latest status_changed activity
  const resolutionEntry = rma.activity.find(
    (e) =>
      e.action === "status_changed" &&
      (typeof e.metadata?.newStatus === "string" &&
        (e.metadata.newStatus === "rejected" || e.metadata.newStatus === "cancelled")),
  );
  const resolutionNotes =
    typeof resolutionEntry?.metadata?.notes === "string"
      ? resolutionEntry.metadata.notes
      : null;

  return (
    <div>
      {/* Rejection/cancellation banner */}
      {(currentStatus === RmaStatus.REJECTED ||
        currentStatus === RmaStatus.CANCELLED) && (
        <div
          className={`mb-6 rounded-xl border px-5 py-4 ${
            currentStatus === RmaStatus.REJECTED
              ? "border-red-200 bg-red-50"
              : "border-gray-200 bg-gray-50"
          }`}
        >
          <div className="flex items-start gap-3">
            <svg
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                currentStatus === RmaStatus.REJECTED ? "text-red-500" : "text-gray-400"
              }`}
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
              />
            </svg>
            <div>
              <p
                className={`text-sm font-medium ${
                  currentStatus === RmaStatus.REJECTED ? "text-red-800" : "text-gray-700"
                }`}
              >
                This return has been {getStatusLabel(currentStatus).toLowerCase()}.
              </p>
              {resolutionNotes && (
                <p
                  className={`mt-1 text-sm ${
                    currentStatus === RmaStatus.REJECTED ? "text-red-700" : "text-gray-600"
                  }`}
                >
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

      {/* Breadcrumb */}
      <div className="mb-6">
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-700">
          My Returns
        </Link>
        <span className="mx-2 text-gray-300">/</span>
        <span className="text-sm font-medium text-gray-900">
          {rma.rmaNumber}
        </span>
      </div>

      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-gray-900">
              {rma.rmaNumber}
            </h1>
            <StatusBadge status={currentStatus} />
            {!isTerminal && (
              <span className="flex items-center gap-1 text-xs text-gray-400">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                </span>
                Live
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Created {new Date(rma.createdAt).toLocaleDateString()}
            {rma.submittedAt &&
              ` — Submitted ${new Date(rma.submittedAt).toLocaleDateString()}`}
            {rma.resolvedAt &&
              ` — Resolved ${new Date(rma.resolvedAt).toLocaleDateString()}`}
          </p>
        </div>
      </div>

      {/* Status Timeline */}
      <div className="mb-8 rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="mb-5 text-sm font-semibold text-gray-900">
          Return Progress
        </h2>
        {isTerminal &&
        (currentStatus === RmaStatus.REJECTED ||
          currentStatus === RmaStatus.CANCELLED) ? (
          <div
            className={`rounded-md px-4 py-3 text-sm ${
              currentStatus === RmaStatus.REJECTED
                ? "bg-red-50 text-red-700"
                : "bg-gray-50 text-gray-600"
            }`}
          >
            This return has been{" "}
            <span className="font-medium">
              {getStatusLabel(currentStatus).toLowerCase()}
            </span>
            .
          </div>
        ) : (
          <div className="flex items-center">
            {STATUS_STEPS.map((stepStatus, i) => {
              const isCurrent = stepStatus === currentStatus;
              const isDone =
                currentStepIndex >= 0 ? i < currentStepIndex : false;
              const isFuture = !isCurrent && !isDone;

              return (
                <div key={stepStatus} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-all duration-500 ${
                        isCurrent
                          ? "bg-blue-600 text-white ring-4 ring-blue-100"
                          : isDone
                            ? "bg-blue-600 text-white"
                            : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {isDone ? (
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={2.5}
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4.5 12.75l6 6 9-13.5"
                          />
                        </svg>
                      ) : (
                        i + 1
                      )}
                    </div>
                    <span
                      className={`mt-2 text-center text-[10px] leading-tight transition-colors duration-500 ${
                        isCurrent
                          ? "font-medium text-blue-700"
                          : isFuture
                            ? "text-gray-400"
                            : "text-gray-600"
                      }`}
                    >
                      {getStatusLabel(stepStatus)}
                    </span>
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div
                      className={`mx-1 h-0.5 flex-1 transition-colors duration-500 ${
                        isDone ? "bg-blue-600" : "bg-gray-200"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Items */}
      <div className="mb-8 rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-sm font-semibold text-gray-900">
            Items ({rma.items.length})
          </h2>
        </div>
        <div className="divide-y divide-gray-100">
          {rma.items.map((item) => (
            <div key={item.id} className="px-6 py-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {item.productName}
                  </p>
                  <p className="text-xs text-gray-500">
                    {item.productSku} — {item.manufacturerName}
                    {item.serialNumber && ` — S/N: ${item.serialNumber}`}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Qty: {item.quantity} —{" "}
                    {REASON_LABELS[item.reason as RmaItemReason] ?? item.reason}
                  </p>
                  {item.reasonDetail && (
                    <p className="mt-1 text-sm text-gray-600">
                      {item.reasonDetail}
                    </p>
                  )}
                </div>
                {item.disposition && (
                  <span className="rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                    {DISPOSITION_LABELS[item.disposition as Disposition] ??
                      item.disposition}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Notes */}
      {rma.notes && (
        <div className="mb-8 rounded-xl border border-gray-200 bg-white px-6 py-4">
          <h2 className="text-sm font-semibold text-gray-900">Notes</h2>
          <p className="mt-2 text-sm text-gray-600">{rma.notes}</p>
        </div>
      )}

      {/* Activity Log */}
      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-sm font-semibold text-gray-900">Activity Log</h2>
        </div>
        <div className="px-6 py-4">
          {rma.activity.length === 0 ? (
            <p className="text-sm text-gray-500">No activity yet.</p>
          ) : (
            <div className="space-y-4">
              {rma.activity.map((entry, i) => (
                <div key={entry.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        i === 0 ? "bg-blue-100" : "bg-gray-100"
                      }`}
                    >
                      <div
                        className={`h-1.5 w-1.5 rounded-full ${
                          i === 0 ? "bg-blue-600" : "bg-gray-400"
                        }`}
                      />
                    </div>
                    {i < rma.activity.length - 1 && (
                      <div className="w-px flex-1 bg-gray-200" />
                    )}
                  </div>
                  <div className="pb-4">
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">
                        {formatAction(entry.action)}
                      </span>
                      {typeof entry.metadata?.newStatus === "string" && (
                        <span className="text-gray-500">
                          {" "}
                          to{" "}
                          {getStatusLabel(
                            entry.metadata.newStatus as RmaStatusType,
                          )}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {entry.performedByName ?? "System"} —{" "}
                      {new Date(entry.createdAt).toLocaleString()}
                    </p>
                    {typeof entry.metadata?.notes === "string" && (
                      <p className="mt-1 text-xs text-gray-500">
                        {entry.metadata.notes}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatAction(action: string): string {
  const map: Record<string, string> = {
    created: "Return created",
    status_changed: "Status changed",
    disposition_assigned: "Disposition assigned",
  };
  return map[action] ?? action;
}
