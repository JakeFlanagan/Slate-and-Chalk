import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "Records" };

export default function RecordsLayout({ children }: LayoutProps<"/app/records">) {
  return (
    <>
      <div className="print:hidden">
        <PageTitle title="Records" />
        <Suspense>
          <Tabs
            tabs={[
              { href: "/app/records", label: "Evidence" },
              { href: "/app/records/reading", label: "Reading log" },
              { href: "/app/records/activities", label: "Trips and clubs" },
              { href: "/app/records/reports", label: "Weekly logs and reviews" },
            ]}
          />
        </Suspense>
      </div>
      {children}
    </>
  );
}
