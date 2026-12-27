import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { children, days, householdSettings } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { forChild, loadDay, loadSnapshot } from "@/lib/days";
import { DEVICE_COOKIE, deviceFromToken } from "@/lib/devices";
import { todayIn } from "@/lib/dates";
import { AutoRefresh } from "./auto-refresh";
import { ChildDay } from "./child-day";
import { PairScreen } from "./pair-screen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Today" };

export default async function ChildPage() {
  const device = await deviceFromToken((await cookies()).get(DEVICE_COOKIE)?.value);
  if (!device) return <PairScreen />;

  const data = await withHousehold(device.householdId, async (tx) => {
    const [child] = await tx.select().from(children).where(eq(children.id, device.childId));
    if (!child) return null;
    const [settings] = await tx.select().from(householdSettings);
    let dayId = child.activeDayId;
    if (!dayId) {
      const [d] = await tx
        .select({ id: days.id })
        .from(days)
        .where(and(eq(days.childId, child.id), eq(days.date, todayIn(settings?.timezone))));
      dayId = d?.id ?? null;
    }
    const day = dayId ? await loadDay(tx, dayId) : null;
    if (!day || day.lessons.length === 0) return { child, day: null, snapshot: null };
    return { child, day, snapshot: await loadSnapshot(tx, day.id) };
  });

  if (!data) return <PairScreen />;
  if (!data.day || !data.snapshot)
    return (
      <main data-theme={data.child.theme} data-mode="light" className="flex min-h-screen items-center justify-center bg-board-frame p-4">
        <AutoRefresh />
        <div className="flex max-w-xl flex-col items-center gap-4 rounded-2xl bg-board p-10 text-center text-board-ink">
          <p className="font-display text-6xl leading-none">Hi {data.child.name}!</p>
          <p className="font-reading text-3xl">No lessons on the board yet.</p>
          <p className="font-reading text-xl opacity-80">They&apos;ll pop up here by themselves when they&apos;re ready.</p>
        </div>
      </main>
    );
  return <ChildDay day={forChild(data.day)} snapshot={data.snapshot} />;
}
