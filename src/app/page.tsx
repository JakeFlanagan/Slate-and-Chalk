import { redirect } from "next/navigation";
import { getSession } from "@/lib/context";
import { userCount } from "@/lib/households";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();
  if (session) redirect("/app");
  if ((await userCount()) === 0) redirect("/setup");
  redirect("/sign-in");
}
