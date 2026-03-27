import { redirect, notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { TrackReturn } from "./track-return";

export default async function TrackReturnPage({
  params,
}: {
  params: Promise<{ rmaNumber: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const { rmaNumber } = await params;
  const caller = await trpc();

  // Find the RMA ID from the human-readable number
  const list = await caller.rma.list({ page: 1, limit: 100 });
  const rma = list.data.find((r) => r.rmaNumber === rmaNumber);
  if (!rma) notFound();

  return <TrackReturn rmaId={rma.id} rmaNumber={rmaNumber} />;
}
