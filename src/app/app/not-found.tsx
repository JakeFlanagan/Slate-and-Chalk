import Link from "next/link";
import { Card, PageTitle, buttonStyles } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageTitle title="Page not found" />
      <Card>
        <p className="mb-5">It may have been deleted, or the link is wrong.</p>
        <Link href="/app" className={buttonStyles.primary}>
          Back to Today
        </Link>
      </Card>
    </>
  );
}
