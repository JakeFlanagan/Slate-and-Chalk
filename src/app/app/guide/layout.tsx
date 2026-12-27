import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "Guide" };

export default function GuideLayout({ children }: LayoutProps<"/app/guide">) {
  return (
    <>
      <div className="print:hidden">
        <PageTitle title="Guide" />
        <Suspense>
          <Tabs
            tabs={[
              { href: "/app/guide", label: "Know your rights" },
              { href: "/app/guide/policies", label: "Policies" },
              { href: "/app/guide/letters", label: "Letters" },
            ]}
          />
        </Suspense>
      </div>
      {children}
    </>
  );
}
