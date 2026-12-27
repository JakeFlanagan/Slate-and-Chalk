import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "Compliance" };

export default function ComplianceLayout({ children }: LayoutProps<"/app/compliance">) {
  return (
    <>
      <PageTitle title="Compliance" />
      <p className="-mt-4 mb-4 max-w-3xl text-muted">Staying on the right side of the rules: dates to remember, what the council asked, and how your child is doing.</p>
      <Suspense>
        <Tabs
          tabs={[
            { href: "/app/compliance", label: "Keep an eye on" },
            { href: "/app/compliance/rules", label: "The rules" },
            { href: "/app/compliance/calendar", label: "Calendar" },
            { href: "/app/compliance/council", label: "Council log" },
            { href: "/app/compliance/wellbeing", label: "Wellbeing" },
          ]}
        />
      </Suspense>
      {children}
    </>
  );
}
