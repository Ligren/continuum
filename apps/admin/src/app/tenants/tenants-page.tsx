"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";

interface Tenant {
  id: string;
  name: string;
  slug: string;
  settings: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  userCount: number;
  rmaCount: number;
}

export function TenantsPage({ initialData }: { initialData: Tenant[] }) {
  const router = useRouter();
  const trpc = useTRPC();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const createTenant = useMutation(
    trpc.tenant.create.mutationOptions({
      onSuccess: () => {
        setShowCreate(false);
        setName("");
        setSlug("");
        router.refresh();
      },
    }),
  );

  function handleNameChange(value: string) {
    setName(value);
    // Auto-generate slug from name
    setSlug(
      value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Tenants</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {initialData.length} organization{initialData.length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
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
          New Tenant
        </button>
      </div>

      {/* Tenant cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {initialData.map((t) => (
          <Link
            key={t.id}
            href={`/tenants/${t.id}`}
            className="rounded-xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 text-sm font-bold text-gray-600">
                  {t.name.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    {t.name}
                  </p>
                  <p className="text-xs font-mono text-gray-500">{t.slug}</p>
                </div>
              </div>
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

            <div className="mt-4 flex items-center gap-6">
              <div>
                <p className="text-xl font-semibold text-gray-900">
                  {t.userCount}
                </p>
                <p className="text-xs text-gray-500">users</p>
              </div>
              <div>
                <p className="text-xl font-semibold text-gray-900">
                  {t.rmaCount}
                </p>
                <p className="text-xs text-gray-500">RMAs</p>
              </div>
              <div className="ml-auto">
                <p className="text-xs text-gray-400">
                  Created {new Date(t.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Create dialog */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900">
              Create Tenant
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Add a new distributor organization to the platform.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g., Pacific Coast Plumbing"
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Slug (subdomain)
                </label>
                <div className="mt-1 flex items-center gap-1">
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="pacific-coast"
                    className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                  <span className="shrink-0 text-xs text-gray-400">
                    .continuum.localhost
                  </span>
                </div>
              </div>
            </div>

            {createTenant.error && (
              <p className="mt-2 text-sm text-red-600">
                {createTenant.error.message}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowCreate(false);
                  setName("");
                  setSlug("");
                }}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                disabled={!name || !slug || createTenant.isPending}
                onClick={() => createTenant.mutate({ name, slug })}
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {createTenant.isPending ? "Creating..." : "Create Tenant"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
