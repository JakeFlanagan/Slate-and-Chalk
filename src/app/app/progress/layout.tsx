import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "Progress" };

export default function ProgressLayout({ children }: LayoutProps<"/app/progress">) {
  return (
    <>
      <PageTitle title="Progress" />
      <Suspense>
        <Tabs
          tabs={[
            { href: "/app/progress", label: "How it's going" },
            { href: "/app/progress/curriculum", label: "Curriculum tracker" },
          ]}
        />
      </Suspense>
      {children}
    </>
  );
}
