import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { buttonStyles } from "@/components/ui";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <AuthFrame title="Page not found">
      <p className="mb-5">That page doesn't exist, or it has been deleted.</p>
      <Link href="/app" className={buttonStyles.primary}>
        Back to Today
      </Link>
    </AuthFrame>
  );
}
