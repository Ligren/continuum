import type { Metadata } from "next";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { Providers } from "@/lib/trpc/provider";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tenants } from "@continuum/db";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Continuum — Admin Dashboard",
  description: "Distributor dashboard for RMA management",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const user = session?.user ?? null;

  if (!user) {
    return (
      <html lang="en">
        <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
          <Providers>{children}</Providers>
        </body>
      </html>
    );
  }

  // Resolve tenant name from session
  let tenantName = "Continuum";
  const headerList = await headers();
  const tenantId = headerList.get("x-tenant-id") ?? user.tenantId;
  if (tenantId) {
    const [tenant] = await db
      .select({ name: tenants.name })
      .from(tenants)
      .where(eq(tenants.id, tenantId));
    if (tenant) tenantName = tenant.name;
  }

  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <Providers>
          <Sidebar tenantName={tenantName} userRole={user.role ?? "csr"} />
          <div className="pl-56">
            <Topbar
              userName={user.name ?? null}
              userEmail={user.email ?? null}
              userRole={user.role ?? null}
            />
            <main className="p-6">{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
