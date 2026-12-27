import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { ResetPasswordForm } from "./form";

export const metadata = { title: "Choose a new password", referrer: "no-referrer" as const };

export default async function ResetPasswordPage(props: PageProps<"/reset-password">) {
  const { token } = await props.searchParams;
  return (
    <AuthFrame title="Choose a new password.">
      {typeof token === "string" && token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p>
          This link has expired or been used.{" "}
          <Link href="/forgot-password" className="font-semibold underline">
            Ask for a new one
          </Link>
          .
        </p>
      )}
    </AuthFrame>
  );
}
