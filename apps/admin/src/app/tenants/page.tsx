import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { TenantsPage } from "./tenants-page";

export default async function TenantsRoute() {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");
  if (session.user.role !== "admin") redirect("/");

  const caller = await trpc();
  const tenants = await caller.tenant.list();

  return <TenantsPage initialData={tenants} />;
}
