import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { PageTitle } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { isOwner } from "@/lib/roles";

export const metadata = { title: "Settings" };

export default async function SettingsLayout({ children }: LayoutProps<"/app/settings">) {
  const ctx = await requireHousehold();
  const tabs = [
    { href: "/app/settings", label: "Household" },
    { href: "/app/settings/history", label: "Changes" },
    { href: "/app/settings/account", label: "Your account" },
    ...(isOwner(ctx.role) ? [{ href: "/app/settings/delete", label: "Export and delete" }] : []),
  ];
  return (
    <>
      <PageTitle title="Settings" />
      <Suspense>
        <Tabs tabs={tabs} />
      </Suspense>
      {children}
    </>
  );
}
