import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { Dashboard } from "./dashboard";

export default async function OverviewPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const caller = await trpc();
  const [rmaStats, warrantyStats, creditSummary, recentRmas, pendingRmas] =
    await Promise.all([
      caller.rma.getStats(),
      caller.warranty.getStats(),
      caller.credit.getSummary(),
      caller.rma.list({ page: 1, limit: 5 }),
      caller.rma.list({ status: "submitted", page: 1, limit: 5 }),
    ]);

  return (
    <Dashboard
      rmaStats={rmaStats}
      warrantyStats={warrantyStats}
      creditSummary={creditSummary}
      recentRmas={recentRmas.data}
      pendingRmas={pendingRmas.data}
    />
  );
}
