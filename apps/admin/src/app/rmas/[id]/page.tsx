import { redirect, notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { eq, and } from "drizzle-orm";
import { warrantyClaims, rmaItems, manufacturers, products, rmas } from "@continuum/db";
import { db } from "@/lib/db";
import { RmaDetail } from "./rma-detail";

export default async function RmaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const { id } = await params;
  const caller = await trpc();

  let rma;
  try {
    rma = await caller.rma.getById({ id });
  } catch {
    notFound();
  }

  // Fetch warranty claims linked to this RMA's items
  const rmaItemIds = rma.items.map((i) => i.id);
  let claims: {
    id: string;
    claimNumber: string;
    status: string;
    expectedCreditAmount: string | null;
    actualCreditAmount: string | null;
    manufacturerName: string;
    productName: string;
    rmaItemId: string;
  }[] = [];

  if (rmaItemIds.length > 0) {
    const { inArray } = await import("drizzle-orm");
    claims = await db
      .select({
        id: warrantyClaims.id,
        claimNumber: warrantyClaims.claimNumber,
        status: warrantyClaims.status,
        expectedCreditAmount: warrantyClaims.expectedCreditAmount,
        actualCreditAmount: warrantyClaims.actualCreditAmount,
        manufacturerName: manufacturers.name,
        productName: products.name,
        rmaItemId: warrantyClaims.rmaItemId,
      })
      .from(warrantyClaims)
      .innerJoin(manufacturers, eq(warrantyClaims.manufacturerId, manufacturers.id))
      .innerJoin(rmaItems, eq(warrantyClaims.rmaItemId, rmaItems.id))
      .innerJoin(products, eq(rmaItems.productId, products.id))
      .where(inArray(warrantyClaims.rmaItemId, rmaItemIds));
  }

  return <RmaDetail rma={rma} warrantyClaims={claims} />;
}
