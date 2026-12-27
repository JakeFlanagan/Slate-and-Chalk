import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "Library" };

export default function LibraryLayout({ children }: LayoutProps<"/app/library">) {
  return (
    <>
      <PageTitle title="Library" />
      <Suspense>
        <Tabs
          tabs={[
            { href: "/app/library", label: "Curriculum" },
            { href: "/app/library/lessons", label: "Lessons" },
          ]}
        />
      </Suspense>
      {children}
    </>
  );
}
