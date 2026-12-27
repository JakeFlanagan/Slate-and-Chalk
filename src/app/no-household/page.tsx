import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { memberships } from "@/lib/context";
import { signOutAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "No household" };

export default async function NoHouseholdPage() {
  const m = await memberships();
  if (!m) redirect("/sign-in");
  if (m.current) redirect("/app");
  return (
    <AuthFrame title="You're not in the household">
      <div className="flex flex-col gap-4">
        <p>Ask the household owner to send you an invitation link.</p>
        <form action={signOutAction}>
          <button className="font-semibold underline">Sign out</button>
        </form>
      </div>
    </AuthFrame>
  );
}
