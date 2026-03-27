import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { NewReturnFlow } from "./new-return-flow";

export default async function NewReturnPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const caller = await trpc();
  const orders = await caller.order.listByCustomer({
    customerId: session.user.id,
  });

  return <NewReturnFlow orders={orders} customerId={session.user.id} />;
}
