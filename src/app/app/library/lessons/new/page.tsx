import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { lessons, units } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { SUBJECTS, lessonSchema } from "@/activities/schema";
import { Notice } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { lessonFields } from "@/lib/days";
import { canEdit } from "@/lib/roles";
import { LessonBuilder } from "../builder";
import { builderExtras } from "../load";

export const metadata = { title: "Make a lesson" };

export default async function NewLessonPage(props: PageProps<"/app/library/lessons/new">) {
  const { from, objective, subject, unit } = await props.searchParams;
  const code = typeof objective === "string" && objective.length <= 60 ? objective : undefined;
  const wantedSubject = SUBJECTS.find((s) => s === subject);
  const unitId = typeof unit === "string" && /^[0-9a-f-]{36}$/.test(unit) ? unit : null;
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return <Notice>Viewers can&apos;t make lessons.</Notice>;
  if (from !== undefined && (typeof from !== "string" || !/^[0-9a-f-]{36}$/.test(from))) notFound();
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const [l] = from ? await tx.select().from(lessons).where(eq(lessons.id, from)) : [];
    const [u] = unitId ? await tx.select({ id: units.id, title: units.title, subject: units.subject }).from(units).where(eq(units.id, unitId)) : [];
    return { l, u, ...(await builderExtras(tx, ctx.settings.region, code)) };
  });
  if (from && !data.l) notFound();
  const copy = data.l ? lessonSchema.parse(lessonFields(data.l)) : null;
  const goal = code ? data.objectives.find((o) => o.code === code) : undefined;
  const start = {
    subject: SUBJECTS.find((s) => s === (data.u?.subject ?? goal?.subject)) ?? wantedSubject,
    goal: goal && { code: goal.code, text: goal.text },
    unit: data.u && { id: data.u.id, title: data.u.title },
    unknownGoal: objective !== undefined && !goal,
  };
  return <LessonBuilder start={start} id={null} lesson={copy && { ...copy, title: `${copy.title} (copy)`.slice(0, 120) }} objectives={data.objectives} childName={data.childName} />;
}
