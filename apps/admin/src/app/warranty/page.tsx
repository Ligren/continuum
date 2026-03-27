import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { WarrantyClaimsPage } from "./warranty-claims";

export default async function WarrantyPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const caller = await trpc();
  const [data, stats] = await Promise.all([
    caller.warranty.list({ page: 1, limit: 50 }),
    caller.warranty.getStats(),
  ]);

  return <WarrantyClaimsPage initialData={data} stats={stats} />;
}
