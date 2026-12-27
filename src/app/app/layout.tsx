import { cookies } from "next/headers";
import { NavLinks } from "@/components/nav";
import { SetupBar } from "@/components/setup-bar";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { regionName } from "@/lib/regions";
import { canEdit } from "@/lib/roles";
import { HIDE_SETUP, setupSteps } from "@/plan/first-run";
import { signOutAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const { household, settings, user, role, householdId } = await requireHousehold();
  const guided = canEdit(role) && (await cookies()).get(HIDE_SETUP)?.value !== "1";
  const steps = guided ? await withHousehold(householdId, (tx) => setupSteps(tx)) : [];
  return (
    <div data-theme={settings.theme} data-mode={settings.colorMode} className="min-h-screen bg-bg text-ink lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-highlight focus:px-3 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <aside className="hidden print:!hidden w-64 shrink-0 flex-col gap-6 bg-nav px-4 py-6 text-nav-ink lg:flex">
        <p className="px-2 font-display text-3xl leading-none">Slate &amp; Chalk</p>
        <nav aria-label="Main">
          <NavLinks orientation="vertical" />
        </nav>
        <div className="mt-auto flex flex-col gap-2 px-2 text-sm">
          <p className="font-semibold">{household.name}</p>
          <p className="opacity-80">
            {regionName(settings.region)}
            {settings.localAuthority ? ` · ${settings.localAuthority}` : ""}
          </p>
          <p className="opacity-80">{user.email}</p>
          <form action={signOutAction}>
            <button className="inline-flex min-h-11 items-center font-semibold underline">Sign out</button>
          </form>
        </div>
      </aside>
      <header className="bg-nav text-nav-ink lg:hidden print:hidden">
        <div className="flex items-center justify-between px-4 pt-2">
          <p className="font-display text-2xl leading-none">Slate &amp; Chalk</p>
          <form action={signOutAction}>
            <button className="inline-flex min-h-11 items-center px-1 text-sm font-semibold underline">Sign out</button>
          </form>
        </div>
        <nav aria-label="Main" data-scroll-row className="overflow-x-auto px-3 py-3">
          <NavLinks orientation="horizontal" />
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8 print:max-w-none print:p-0">
        <SetupBar steps={steps} />
        {children}
      </main>
    </div>
  );
}
