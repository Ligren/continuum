import { redirect, notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { TenantDetail } from "./tenant-detail";

export default async function TenantDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");
  if (session.user.role !== "admin") redirect("/");

  const { id } = await params;
  const caller = await trpc();

  try {
    const tenant = await caller.tenant.getById({ id });
    return <TenantDetail tenant={tenant} />;
  } catch {
    notFound();
  }
}
