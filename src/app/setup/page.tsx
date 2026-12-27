import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { userCount } from "@/lib/households";
import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up" };

export default async function SetupPage() {
  if ((await userCount()) > 0) redirect("/sign-in");
  return (
    <AuthFrame
      title="Welcome. Let's set up your household."
      intro={
        <p>
          This takes about two minutes. Afterwards we&apos;ll show you what to do next, one step at a time. Everything you enter stays
          on this server, and you can change it later.
        </p>
      }
    >
      <SetupForm />
    </AuthFrame>
  );
}
