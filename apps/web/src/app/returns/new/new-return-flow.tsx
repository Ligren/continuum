"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTRPC } from "@/lib/trpc/client";
import { useMutation } from "@tanstack/react-query";
import { REASON_LABELS, type RmaItemReason } from "@continuum/shared";
import { EmptyState } from "@/components/empty-state";

interface OrderItem {
  id: string;
  orderId: string;
  quantity: number;
  unitPrice: string;
  serialNumber: string | null;
  productId: string;
  productName: string;
  productSku: string;
  manufacturerName: string;
}

interface Order {
  id: string;
  orderNumber: string;
  orderDate: string | null;
  status: string;
  createdAt: Date;
  customerName: string | null;
  customerEmail: string;
  items: OrderItem[];
}

interface AiAnalysis {
  description: string;
  suggestedReason: string;
  confidence: number;
  warrantyEligible: boolean;
  details: string;
}

interface ReturnItem {
  orderItemId: string;
  productId: string;
  productName: string;
  productSku: string;
  maxQty: number;
  quantity: number;
  reason: RmaItemReason;
  reasonDetail: string;
  imageUrls: string[];
  aiAnalysis: AiAnalysis | null;
  aiLoading: boolean;
}

const REASON_OPTIONS = Object.entries(REASON_LABELS) as [
  RmaItemReason,
  string,
][];

export function NewReturnFlow({
  orders,
  customerId,
}: {
  orders: Order[];
  customerId: string;
}) {
  const router = useRouter();
  const trpc = useTRPC();
  const [step, setStep] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [returnItems, setReturnItems] = useState<ReturnItem[]>([]);
  const [notes, setNotes] = useState("");
  const [createdRmaNumber, setCreatedRmaNumber] = useState<string | null>(null);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId);

  const createRma = useMutation(
    trpc.rma.create.mutationOptions({
      onSuccess: (data) => {
        setCreatedRmaNumber(data.rmaNumber);
        setStep(4);
      },
    }),
  );

  function handleSelectOrder(orderId: string) {
    setSelectedOrderId(orderId);
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      setReturnItems(
        order.items.map((item) => ({
          orderItemId: item.id,
          productId: item.productId,
          productName: item.productName,
          productSku: item.productSku,
          maxQty: item.quantity,
          quantity: 0,
          reason: "defective" as RmaItemReason,
          reasonDetail: "",
          imageUrls: [],
          aiAnalysis: null,
          aiLoading: false,
        })),
      );
    }
    setStep(2);
  }

  function updateItem(index: number, updates: Partial<ReturnItem>) {
    setReturnItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...updates } : item)),
    );
  }

  async function analyzeImage(index: number) {
    const item = returnItems[index];
    if (!item) return;
    updateItem(index, { aiLoading: true });

    try {
      const res = await fetch("/api/analyze-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: item.productName,
          productSku: item.productSku,
        }),
      });
      const analysis: AiAnalysis = await res.json();
      updateItem(index, {
        aiAnalysis: analysis,
        aiLoading: false,
        reason: (analysis.suggestedReason as RmaItemReason) ?? item.reason,
        reasonDetail: analysis.description,
      });
    } catch {
      updateItem(index, { aiLoading: false });
    }
  }

  const selectedItems = returnItems.filter((item) => item.quantity > 0);

  function handleSubmit() {
    createRma.mutate({
      customerId,
      notes: notes || undefined,
      items: selectedItems.map((item) => ({
        productId: item.productId,
        orderItemId: item.orderItemId,
        quantity: item.quantity,
        reason: item.reason,
        reasonDetail: item.reasonDetail || undefined,
        imageUrls: item.imageUrls,
      })),
    });
  }

  if (orders.length === 0) {
    return (
      <EmptyState
        title="No orders found"
        description="You don't have any fulfilled orders to create a return against."
      />
    );
  }

  return (
    <div>
      {/* Step indicator */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-gray-900">New Return</h1>
        <div className="mt-4 flex items-center gap-2">
          {["Select Order", "Choose Items", "Review"].map((label, i) => {
            const stepNum = i + 1;
            const active = step === stepNum;
            const done = step > stepNum;
            return (
              <div key={label} className="flex items-center gap-2">
                {i > 0 && (
                  <div
                    className={`h-px w-8 ${done ? "bg-blue-600" : "bg-gray-200"}`}
                  />
                )}
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium ${
                      active
                        ? "bg-blue-600 text-white"
                        : done
                          ? "bg-blue-100 text-blue-700"
                          : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {done ? (
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    ) : (
                      stepNum
                    )}
                  </div>
                  <span
                    className={`text-sm ${active ? "font-medium text-gray-900" : "text-gray-500"}`}
                  >
                    {label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 1: Select Order */}
      {step === 1 && (
        <div className="space-y-3">
          <p className="text-sm text-gray-600 mb-4">
            Which order contains the items you'd like to return?
          </p>
          {orders.map((order) => (
            <button
              key={order.id}
              onClick={() => handleSelectOrder(order.id)}
              className="w-full rounded-xl border border-gray-200 bg-white px-6 py-4 text-left transition-shadow hover:shadow-md hover:border-blue-300"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    {order.orderNumber}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {order.orderDate
                      ? new Date(order.orderDate).toLocaleDateString()
                      : "No date"}
                    {" — "}
                    {order.items.length} item
                    {order.items.length === 1 ? "" : "s"}
                  </p>
                </div>
                <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {order.items.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center rounded-md bg-gray-50 px-2 py-1 text-xs text-gray-600"
                  >
                    {item.productName} (x{item.quantity})
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Step 2: Choose Items */}
      {step === 2 && selectedOrder && (
        <div>
          <p className="text-sm text-gray-600 mb-4">
            Select items from <span className="font-medium">{selectedOrder.orderNumber}</span> to return.
          </p>
          <div className="space-y-4">
            {returnItems.map((item, index) => (
              <div
                key={item.orderItemId}
                className={`rounded-xl border bg-white p-5 transition-colors ${
                  item.quantity > 0 ? "border-blue-300 shadow-sm" : "border-gray-200"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {item.productName}
                    </p>
                    <p className="text-xs text-gray-500">{item.productSku}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-500">Qty:</label>
                    <select
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(index, {
                          quantity: parseInt(e.target.value, 10),
                        })
                      }
                      className="rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value={0}>0 (skip)</option>
                      {Array.from({ length: item.maxQty }, (_, i) => i + 1).map(
                        (n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>

                {item.quantity > 0 && (
                  <div className="mt-4 space-y-3 border-t border-gray-100 pt-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700">
                        Reason
                      </label>
                      <select
                        value={item.reason}
                        onChange={(e) =>
                          updateItem(index, {
                            reason: e.target.value as RmaItemReason,
                          })
                        }
                        className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      >
                        {REASON_OPTIONS.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700">
                        Details
                      </label>
                      <textarea
                        value={item.reasonDetail}
                        onChange={(e) =>
                          updateItem(index, { reasonDetail: e.target.value })
                        }
                        placeholder="Describe the issue..."
                        rows={2}
                        className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700">
                        Photos (optional)
                      </label>
                      <div className="mt-1 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(index, {
                              imageUrls: [
                                ...item.imageUrls,
                                `/uploads/placeholder-${Date.now()}.jpg`,
                              ],
                            })
                          }
                          className="rounded-md border border-dashed border-gray-300 px-3 py-2 text-xs text-gray-500 hover:border-gray-400 hover:text-gray-600"
                        >
                          + Add photo
                        </button>
                        {item.imageUrls.length > 0 && (
                          <span className="text-xs text-gray-500">
                            {item.imageUrls.length} photo
                            {item.imageUrls.length === 1 ? "" : "s"} attached
                          </span>
                        )}
                      </div>

                      {/* AI Analysis button */}
                      {item.imageUrls.length > 0 && !item.aiAnalysis && (
                        <button
                          type="button"
                          disabled={item.aiLoading}
                          onClick={() => analyzeImage(index)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:from-violet-700 hover:to-blue-700 disabled:opacity-50 transition-all"
                        >
                          {item.aiLoading ? (
                            <>
                              <div className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
                              </svg>
                              Analyze with AI
                            </>
                          )}
                        </button>
                      )}

                      {/* AI Analysis result card */}
                      {item.aiAnalysis && (
                        <div className="mt-3 rounded-lg border border-violet-200 bg-gradient-to-br from-violet-50 to-blue-50 p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-1.5">
                              <svg className="h-4 w-4 text-violet-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
                              </svg>
                              <span className="text-xs font-semibold text-violet-700">AI Analysis</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {item.aiAnalysis.warrantyEligible ? (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                                  Warranty Eligible
                                </span>
                              ) : (
                                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
                                  Not Warranty
                                </span>
                              )}
                              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                                {Math.round(item.aiAnalysis.confidence * 100)}% confidence
                              </span>
                            </div>
                          </div>
                          <p className="mt-2 text-sm text-gray-700">
                            {item.aiAnalysis.description}
                          </p>
                          <p className="mt-2 text-xs text-gray-500">
                            {item.aiAnalysis.details}
                          </p>
                          <div className="mt-3 flex items-center gap-2">
                            <span className="text-[10px] text-gray-400">
                              Reason and details auto-filled from analysis
                            </span>
                            <button
                              type="button"
                              onClick={() => updateItem(index, { aiAnalysis: null })}
                              className="text-[10px] text-violet-600 hover:text-violet-700"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between">
            <button
              onClick={() => setStep(1)}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Back
            </button>
            <button
              onClick={() => setStep(3)}
              disabled={selectedItems.length === 0}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              Review ({selectedItems.length} item
              {selectedItems.length === 1 ? "" : "s"})
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Review & Confirm */}
      {step === 3 && (
        <div>
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-6 py-4">
              <p className="text-sm font-semibold text-gray-900">
                Review your return request
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                Order: {selectedOrder?.orderNumber}
              </p>
            </div>
            <div className="divide-y divide-gray-100">
              {selectedItems.map((item) => (
                <div key={item.orderItemId} className="px-6 py-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {item.productName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {item.productSku} — Qty: {item.quantity}
                      </p>
                    </div>
                    <span className="rounded-md bg-gray-50 px-2 py-1 text-xs text-gray-600">
                      {REASON_LABELS[item.reason]}
                    </span>
                  </div>
                  {item.reasonDetail && (
                    <p className="mt-2 text-sm text-gray-600">
                      {item.reasonDetail}
                    </p>
                  )}
                  {item.aiAnalysis && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                        </svg>
                        AI-Analyzed — {Math.round(item.aiAnalysis.confidence * 100)}%
                      </span>
                      {item.aiAnalysis.warrantyEligible && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          Warranty Eligible
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {notes && (
              <div className="border-t border-gray-100 px-6 py-4">
                <p className="text-xs font-medium text-gray-500">Notes</p>
                <p className="mt-1 text-sm text-gray-700">{notes}</p>
              </div>
            )}
          </div>

          <div className="mt-4">
            <label className="block text-xs font-medium text-gray-700">
              Additional notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional information..."
              rows={2}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {createRma.error && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {createRma.error.message}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <button
              onClick={() => setStep(2)}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Back
            </button>
            <button
              onClick={handleSubmit}
              disabled={createRma.isPending}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {createRma.isPending ? "Submitting..." : "Submit Return Request"}
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Success */}
      {step === 4 && createdRmaNumber && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
            <svg className="h-7 w-7 text-green-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <h2 className="mt-4 text-lg font-semibold text-gray-900">
            Return request submitted
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Your RMA number is{" "}
            <span className="font-mono font-semibold text-gray-900">
              {createdRmaNumber}
            </span>
          </p>
          <p className="mt-4 text-sm text-gray-500">
            We'll review your request and get back to you soon.
          </p>
          <div className="mt-6 flex gap-3">
            <button
              onClick={() => router.push(`/track/${createdRmaNumber}`)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Track Return
            </button>
            <button
              onClick={() => router.push("/")}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Back to My Returns
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
