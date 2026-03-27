import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { VendorCreditsPage } from "./vendor-credits";

export default async function CreditsPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const caller = await trpc();
  const [data, summary] = await Promise.all([
    caller.credit.list({ page: 1, limit: 100 }),
    caller.credit.getSummary(),
  ]);

  return <VendorCreditsPage initialData={data} summary={summary} />;
}
