import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { MyReturns } from "./my-returns";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/signin");

  return (
    <MyReturns
      userId={session.user.id}
      userName={session.user.name}
    />
  );
}
