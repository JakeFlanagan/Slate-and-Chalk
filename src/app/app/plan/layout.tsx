import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "Plan" };

export default function PlanLayout({ children }: LayoutProps<"/app/plan">) {
  return (
    <>
      <PageTitle title="Plan" />
      <Suspense>
        <Tabs
          tabs={[
            { href: "/app/plan", label: "Calendar" },
            { href: "/app/plan/units", label: "Units" },
            { href: "/app/plan/timetable", label: "Timetable" },
            { href: "/app/plan/year", label: "Year and terms" },
            { href: "/app/plan/ready", label: "Ready-made plans" },
            { href: "/app/plan/pack", label: "Planning pack" },
            { href: "/app/plan/import", label: "Import" },
          ]}
        />
      </Suspense>
      {children}
    </>
  );
}
