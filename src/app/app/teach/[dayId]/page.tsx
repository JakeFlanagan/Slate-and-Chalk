import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { days } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { TeacherPicker } from "@/components/teacher-picker";
import { requireHousehold } from "@/lib/context";
import { loadDay, loadSnapshot } from "@/lib/days";
import { householdPeople } from "@/lib/people";
import { canEdit } from "@/lib/roles";
import { TeacherDay } from "./teacher-day";

export const metadata = { title: "Teach" };

export default async function TeachDayPage(props: PageProps<"/app/teach/[dayId]">) {
  const { dayId } = await props.params;
  if (!/^[0-9a-f-]{36}$/.test(dayId)) notFound();
  const ctx = await requireHousehold();
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const day = await loadDay(tx, dayId);
    if (!day) return null;
    const [{ teacherId }] = await tx.select({ teacherId: days.teacherId }).from(days).where(eq(days.id, dayId));
    return { day, teacherId, snapshot: await loadSnapshot(tx, dayId) };
  });
  if (!data) notFound();
  const people = await householdPeople(ctx.householdId);
  return (
    <div className="flex flex-col gap-4">
      {people.length > 1 && canEdit(ctx.role) && <TeacherPicker dayId={dayId} current={data.teacherId} people={people} />}
      <TeacherDay day={data.day} snapshot={data.snapshot} canEdit={canEdit(ctx.role)} />
    </div>
  );
}
