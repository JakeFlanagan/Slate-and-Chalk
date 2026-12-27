"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { withHousehold } from "@/db/tenant";
import { describePackErrors, lessonSchema } from "@/activities/schema";
import type { FormState } from "@/components/forms";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { dateField } from "@/lib/validation";
import { deleteLesson, putOnDay, saveLesson } from "@/plan/library";
import { reflow } from "@/plan/planner";

const uuid = z.string().uuid();

export async function saveLessonAction(id: string | null, input: unknown): Promise<{ id?: string; errors?: string[] }> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return { errors: ["Viewers can't change lessons."] };
  if (id !== null && !uuid.safeParse(id).success) return { errors: ["That lesson wasn't found."] };
  const r = lessonSchema.safeParse(input);
  if (!r.success) return { errors: describePackErrors(r.error, input) };
  const saved = await withHousehold(ctx.householdId, async (tx) => {
    const out = await saveLesson(tx, ctx.householdId, id, r.data);
    if (out) await audit(tx, ctx.householdId, ctx.user.id, id ? "lesson.saved" : "lesson.created", out, { title: r.data.title });
    return out;
  });
  if (!saved) return { errors: ["That lesson wasn't found."] };
  revalidatePath("/app", "layout");
  return { id: saved };
}

export async function deleteLessonAction(id: string, _: FormState): Promise<FormState> {
  void _;
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role) || !uuid.safeParse(id).success) return { message: "You can't delete this lesson." };
  const result = await withHousehold(ctx.householdId, async (tx) => {
    const r = await deleteLesson(tx, id);
    if (r === "deleted" || r === "hidden") await audit(tx, ctx.householdId, ctx.user.id, "lesson.deleted", id);
    return r;
  });
  if (result === "planned") return { message: "This lesson is still in the plan. Take it out of its unit or day first." };
  if (result === "missing") return { message: "Built-in lessons can't be deleted." };
  revalidatePath("/app", "layout");
  redirect("/app/library/lessons");
}

const dayInput = z.object({
  childId: uuid,
  date: dateField,
  startsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal("")),
});

export async function putOnDayAction(lessonId: string, _: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role) || !uuid.safeParse(lessonId).success) return { message: "Viewers can't change the plan." };
  const r = dayInput.safeParse({ childId: fd.get("childId"), date: fd.get("date"), startsAt: fd.get("startsAt") ?? "" });
  if (!r.success) return { message: "Choose a child and a date." };
  const today = todayIn(ctx.settings.timezone);
  if (r.data.date < today) return { message: "Choose today or a later date." };
  const dayId = await withHousehold(ctx.householdId, async (tx) => {
    const day = await putOnDay(tx, ctx.householdId, { lessonId, childId: r.data.childId, date: r.data.date, startsAt: r.data.startsAt || null });
    if (!day) return null;
    await reflow(tx, ctx.householdId, r.data.childId, today);
    await audit(tx, ctx.householdId, ctx.user.id, "lesson.planned", lessonId, { date: r.data.date });
    return day;
  });
  if (!dayId) return { message: "That didn't work. Try again." };
  revalidatePath("/app", "layout");
  redirect(`/app/teach/${dayId}`);
}
