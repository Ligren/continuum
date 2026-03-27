import type { Metadata } from "next";
import { Providers } from "@/lib/trpc/provider";
import { resolveTenant } from "@/lib/tenant";
import { auth } from "@/lib/auth";
import { Header } from "@/components/header";
import { ToastProvider } from "@/components/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "Continuum — Customer Portal",
  description: "Customer-facing RMA portal",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [tenant, session] = await Promise.all([resolveTenant(), auth()]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <Providers>
          <ToastProvider>
            <Header
              tenantName={tenant?.name ?? "Continuum"}
              userName={session?.user?.name ?? null}
              userEmail={session?.user?.email ?? null}
            />
            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
              {children}
            </main>
          </ToastProvider>
        </Providers>
      </body>
    </html>
  );
}
