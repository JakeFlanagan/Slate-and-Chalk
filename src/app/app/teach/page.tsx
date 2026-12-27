import Link from "next/link";
import { asc, desc, eq, inArray, isNull, and } from "drizzle-orm";
import { children, days, devices, scheduledLessons } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { Badge, Button, Card, CardTitle, Initial, NoChild, PageTitle, buttonStyles, linkStyles, plural } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { putOnScreen, revokeDevice } from "./actions";
import { ImportForm, PairButton } from "./client";

export const metadata = { title: "Teach" };

const STATUS: Record<string, { label: string; tone: "neutral" | "good" | "warn" }> = {
  planned: { label: "Planned", tone: "neutral" },
  in_progress: { label: "Under way", tone: "warn" },
  done: { label: "Done", tone: "good" },
  skipped: { label: "Skipped", tone: "neutral" },
};

export default async function TeachPage() {
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const today = todayIn(ctx.settings.timezone);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await tx.select().from(children).where(eq(children.archived, false)).orderBy(asc(children.createdAt));
    const ids = kids.map((k) => k.id);
    const ds = ids.length ? await tx.select().from(days).where(inArray(days.childId, ids)).orderBy(desc(days.date)).limit(60) : [];
    const counts = ds.length
      ? await tx.select({ dayId: scheduledLessons.dayId, lessonId: scheduledLessons.lessonId }).from(scheduledLessons).where(inArray(scheduledLessons.dayId, ds.map((d) => d.id)))
      : [];
    const devs = ids.length
      ? await tx.select().from(devices).where(and(inArray(devices.childId, ids), isNull(devices.revokedAt))).orderBy(asc(devices.createdAt))
      : [];
    return { kids, ds, counts, devs };
  });

  return (
    <>
      <PageTitle eyebrow={niceDate(today)} title="Teach" />
      {data.kids.length === 0 ? (
        <NoChild />
      ) : (
        <div className="flex flex-col gap-6">
          {data.kids.map((k) => {
            const kidDays = data.ds.filter((d) => d.childId === k.id);
            const active = kidDays.find((d) => d.id === k.activeDayId);
            const todays = kidDays.find((d) => d.date === today);
            const onScreen = active ?? todays;
            const screens = data.devs.filter((d) => d.childId === k.id);
            return (
              <Card key={k.id}>
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <Initial name={k.name} colour={k.colour} />
                  <h2 className="text-2xl font-bold">{k.name}</h2>
                  {onScreen && (
                    <Link href={`/app/teach/${onScreen.id}`} className={`${buttonStyles.primary} ml-auto`}>
                      Teach {onScreen.date === today ? "today" : niceDate(onScreen.date, { day: "numeric", month: "short" })}
                    </Link>
                  )}
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="mb-2 font-bold">Days</h3>
                    {kidDays.length === 0 ? (
                      <div className="flex flex-col items-start gap-3">
                        <p className="text-muted">No lessons on any day yet. Make one, choose a day for it, and that day appears here ready to teach.</p>
                        {editable && (
                          <Link href="/app/library/lessons/new" className={buttonStyles.primary}>
                            Make a lesson
                          </Link>
                        )}
                      </div>
                    ) : (
                      <ul className="flex flex-col divide-y divide-line">
                        {kidDays.slice(0, 10).map((d) => {
                          const n = data.counts.filter((c) => c.dayId === d.id).length;
                          const isOn = onScreen?.id === d.id;
                          return (
                            <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                              <Link href={`/app/teach/${d.id}`} className={linkStyles}>
                                {niceDate(d.date, { weekday: "short", day: "numeric", month: "short" })}
                              </Link>
                              <span className="text-sm text-muted">{plural(n, "lesson")}</span>
                              <Badge tone={STATUS[d.status].tone}>{STATUS[d.status].label}</Badge>
                              {isOn ? (
                                <Badge tone="good">On screen</Badge>
                              ) : (
                                editable && (
                                  <form action={putOnScreen.bind(null, k.id, d.id)} className="ml-auto">
                                    <Button variant="ghost" type="submit" className="px-2 text-sm underline">
                                      Put on screen
                                    </Button>
                                  </form>
                                )
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-col gap-3">
                    <h3 className="font-bold">{k.name}&apos;s screen</h3>
                    <p className="text-sm text-muted">Use any tablet, laptop or phone. {k.name} sees the lesson there, and you see their answers here.</p>
                    {screens.length === 0 ? (
                      <p className="text-muted">No screen paired yet. Press the button, then type the code on their device.</p>
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {screens.map((s) => (
                          <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-3 py-2">
                            <span className="font-semibold">{s.name}</span>
                            <span className="text-sm text-muted">
                              {s.lastSeenAt ? `last seen ${s.lastSeenAt.toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}` : "not used yet"}
                            </span>
                            {editable && (
                              <ConfirmForm ask="Disconnect this screen? You can pair it again with a new code." action={revokeDevice.bind(null, s.id)} className="ml-auto">
                                <Button variant="ghost" type="submit" className="px-2 text-sm text-bad underline">
                                  Unpair
                                </Button>
                              </ConfirmForm>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {editable && <PairButton childId={k.id} childName={k.name} />}
                  </div>
                </div>
              </Card>
            );
          })}
          {editable && (
            <Card>
              <CardTitle>Already have a lesson file?</CardTitle>
              <p className="mb-4 text-sm text-muted">Skip this if you make lessons in the app. It&apos;s for files someone sent you, or a spreadsheet you filled in.</p>
              <ImportForm kids={data.kids.map((k) => ({ id: k.id, name: k.name }))} today={today} />
            </Card>
          )}
        </div>
      )}
    </>
  );
}
