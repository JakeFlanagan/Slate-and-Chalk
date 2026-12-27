import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { Notice } from "@/components/ui";
import { getSession } from "@/lib/context";
import { userCount } from "@/lib/households";
import { safeNext } from "@/lib/validation";
import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function SignInPage(props: PageProps<"/sign-in">) {
  const { next, reset } = await props.searchParams;
  if (await getSession()) redirect(safeNext(next));
  if ((await userCount()) === 0) redirect("/setup");
  return (
    <AuthFrame title="Good to see you." intro={<p>Sign in to plan, teach and keep your records.</p>}>
      {reset === "1" && (
        <div className="mb-5">
          <Notice tone="good">Your new password is saved. Sign in with it.</Notice>
        </div>
      )}
      <SignInForm next={typeof next === "string" ? next : undefined} />
      <p className="mt-5 text-sm">
        <Link href="/forgot-password" className="font-semibold underline">
          Forgotten your password?
        </Link>
      </p>
    </AuthFrame>
  );
}
