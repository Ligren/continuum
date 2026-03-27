"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";

interface TenantUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  createdAt: Date;
}

interface TenantData {
  id: string;
  name: string;
  slug: string;
  settings: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  userCount: number;
  rmaCount: number;
  users: TenantUser[];
}

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700",
  csr: "bg-blue-100 text-blue-700",
  warehouse: "bg-amber-100 text-amber-700",
  finance: "bg-emerald-100 text-emerald-700",
  customer: "bg-gray-100 text-gray-600",
};

export function TenantDetail({ tenant }: { tenant: TenantData }) {
  const router = useRouter();
  const trpc = useTRPC();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(tenant.name);
  const [editSlug, setEditSlug] = useState(tenant.slug);

  const updateTenant = useMutation(
    trpc.tenant.update.mutationOptions({
      onSuccess: () => {
        setEditing(false);
        router.refresh();
      },
    }),
  );

  const settingsJson = tenant.settings
    ? JSON.stringify(tenant.settings, null, 2)
    : "{}";

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mb-4">
        <Link
          href="/tenants"
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          Tenants
        </Link>
        <span className="mx-2 text-gray-300">/</span>
        <span className="text-sm font-medium text-gray-900">{tenant.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between rounded-xl border border-gray-200 bg-white px-6 py-5">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 text-lg font-bold text-gray-600">
            {tenant.name.charAt(0)}
          </div>
          <div>
            <h1 className="text-xl font-semibold text-gray-900">
              {tenant.name}
            </h1>
            <p className="mt-0.5 text-sm font-mono text-gray-500">
              {tenant.slug}.continuum.localhost
            </p>
          </div>
        </div>
        <button
          onClick={() => setEditing(true)}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Edit
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: stats + users */}
        <div className="lg:col-span-2 space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
              <p className="text-xs font-medium text-gray-500">Users</p>
              <p className="mt-1 text-2xl font-semibold text-gray-900">
                {tenant.userCount}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
              <p className="text-xs font-medium text-gray-500">RMAs</p>
              <p className="mt-1 text-2xl font-semibold text-gray-900">
                {tenant.rmaCount}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
              <p className="text-xs font-medium text-gray-500">Created</p>
              <p className="mt-1 text-sm font-medium text-gray-900">
                {new Date(tenant.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Users table */}
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-gray-900">
                Users ({tenant.users.length})
              </h2>
            </div>
            <table className="min-w-full divide-y divide-gray-50">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-5 py-2 text-left text-xs font-medium text-gray-500">
                    Name
                  </th>
                  <th className="px-5 py-2 text-left text-xs font-medium text-gray-500">
                    Email
                  </th>
                  <th className="px-5 py-2 text-left text-xs font-medium text-gray-500">
                    Role
                  </th>
                  <th className="px-5 py-2 text-left text-xs font-medium text-gray-500">
                    Joined
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {tenant.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-2.5 text-sm text-gray-900">
                      {u.name ?? "--"}
                    </td>
                    <td className="px-5 py-2.5 text-sm text-gray-600">
                      {u.email}
                    </td>
                    <td className="px-5 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${ROLE_COLORS[u.role] ?? "bg-gray-100 text-gray-600"}`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-sm text-gray-400">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: settings */}
        <div className="space-y-6">
          <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
            <h2 className="text-sm font-semibold text-gray-900">Settings</h2>
            <pre className="mt-3 overflow-x-auto rounded-md bg-gray-50 p-3 text-xs text-gray-700">
              {settingsJson}
            </pre>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
            <h2 className="text-sm font-semibold text-gray-900">Details</h2>
            <dl className="mt-2 space-y-2">
              <div className="flex justify-between">
                <dt className="text-xs text-gray-500">Tenant ID</dt>
                <dd className="text-xs font-mono text-gray-600">
                  {tenant.id.slice(0, 8)}...
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-xs text-gray-500">Last updated</dt>
                <dd className="text-xs text-gray-600">
                  {new Date(tenant.updatedAt).toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-xs text-gray-500">Portal URL</dt>
                <dd className="text-xs font-mono text-blue-600">
                  {tenant.slug}.continuum.localhost:3000
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Edit dialog */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900">
              Edit Tenant
            </h3>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Slug
                </label>
                <input
                  type="text"
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {updateTenant.error && (
              <p className="mt-2 text-sm text-red-600">
                {updateTenant.error.message}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  setEditing(false);
                  setEditName(tenant.name);
                  setEditSlug(tenant.slug);
                }}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                disabled={updateTenant.isPending || (!editName && !editSlug)}
                onClick={() =>
                  updateTenant.mutate({
                    id: tenant.id,
                    name: editName !== tenant.name ? editName : undefined,
                    slug: editSlug !== tenant.slug ? editSlug : undefined,
                  })
                }
                className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {updateTenant.isPending ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
