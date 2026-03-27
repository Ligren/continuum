import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { trpc } from "@/lib/trpc/server";
import { RmaList } from "./rma-list";

export default async function RmasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const page = typeof sp.page === "string" ? parseInt(sp.page, 10) : 1;

  const caller = await trpc();
  const data = await caller.rma.list({
    status: status as never,
    page: isNaN(page) ? 1 : page,
    limit: 20,
  });

  return <RmaList initialData={data} currentStatus={status} currentPage={page} />;
}
