import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { ForgotPasswordForm } from "./form";

export const metadata = { title: "Forgotten password" };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame title="Forgotten your password?" intro={<p>Enter your email and we&apos;ll send you a link to choose a new one.</p>}>
      <ForgotPasswordForm />
      <p className="mt-5 text-sm">
        <Link href="/sign-in" className="font-semibold underline">
          Back to sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
