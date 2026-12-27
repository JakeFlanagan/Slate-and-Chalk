"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/forms";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { dateField } from "@/lib/validation";
import { LEVELS, STAGES, type Level, type StageId } from "@/plans/ready";
import { removePlan, addPlan } from "@/plans/apply";

const form = z.object({ childId: z.string().uuid(), start: dateField, timetable: z.string().optional() });
const stage = z.enum(STAGES.map((s) => s.id) as [StageId, ...StageId[]]);
const level = z.enum(LEVELS.map((l) => l.id) as [Level, ...Level[]]);

export async function startReadyPlan(stageId: string, levelId: string, _: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return { message: "Viewers can't change the plan." };
  const s = stage.safeParse(stageId);
  const l = level.safeParse(levelId);
  const f = form.safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
  if (!s.success || !l.success || !f.success) return { message: "Choose a child and a real start date." };
  const today = todayIn(ctx.settings.timezone);
  const r = await addPlan(
    { householdId: ctx.householdId, userId: ctx.user.id, childId: f.data.childId, today },
    { stage: s.data, level: l.data, start: f.data.start < today ? today : f.data.start, replaceTimetable: Boolean(f.data.timetable) },
  );
  if (!r.ok) return { message: r.errors[0] };
  revalidatePath("/app", "layout");
  if (!r.lessons) return { ok: true, message: "They already have every lesson in this plan." };
  const inCalendar = r.unplaced
    ? `${r.unplaced} of them don't fit before the school year ends. They stay in their units, and go into the calendar when you add the next school year or more lesson spaces.`
    : "They're all in the calendar.";
  return { ok: true, message: `${r.lessons} lessons added. ${inCalendar}${r.alreadyThere ? ` ${r.alreadyThere} were already there and left alone.` : ""}${r.timetable ? " The timetable was set to match." : ""}` };
}

export async function removeReadyPlan(childId: string, title: string) {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role) || !z.string().uuid().safeParse(childId).success) return;
  await removePlan({ householdId: ctx.householdId, userId: ctx.user.id, childId, today: todayIn(ctx.settings.timezone) }, title);
  revalidatePath("/app", "layout");
}
