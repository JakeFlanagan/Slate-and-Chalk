"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { children, days, devices, member } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { createPairingCode } from "@/lib/devices";
import { notify } from "@/lib/live";
import { importPack, parseLessonFile, type ImportResult } from "@/lib/packs";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { dateField } from "@/lib/validation";

export async function pairScreen(childId: string): Promise<{ code?: string; expiresAt?: string; error?: string }> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return { error: "Viewers can't pair screens." };
  try {
    const { code, expiresAt } = await createPairingCode(ctx.householdId, childId, ctx.user.id);
    return { code, expiresAt: expiresAt.toISOString() };
  } catch {
    return { error: "Couldn't make a code." };
  }
}

export async function revokeDevice(deviceId: string) {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return;
  await withHousehold(ctx.householdId, async (tx) => {
    await tx.update(devices).set({ revokedAt: new Date() }).where(and(eq(devices.id, deviceId), isNull(devices.revokedAt)));
    await audit(tx, ctx.householdId, ctx.user.id, "device.revoked", deviceId);
  });
  revalidatePath("/app/teach");
}

export async function putOnScreen(childId: string, dayId: string | null) {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [c] = await tx.select({ activeDayId: children.activeDayId }).from(children).where(eq(children.id, childId));
    if (!c) return;
    if (dayId) {
      const [d] = await tx.select({ id: days.id }).from(days).where(and(eq(days.id, dayId), eq(days.childId, childId)));
      if (!d) return;
    }
    await tx.update(children).set({ activeDayId: dayId }).where(eq(children.id, childId));
    if (c.activeDayId && c.activeDayId !== dayId) await notify(tx, { d: c.activeDayId, t: "switch" });
  });
  revalidatePath("/app/teach");
}

export type ImportState = { ok?: boolean; message?: string; errors?: string[]; dayId?: string };

const importForm = z.object({
  childId: z.string().uuid().optional(),
  date: dateField.optional().or(z.literal("")),
  putOnScreen: z.string().optional(),
  replaceTimetable: z.string().optional(),
});

export async function importPackAction(_: ImportState, formData: FormData): Promise<ImportState> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return { message: "Viewers can't import lessons." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose a lesson file." };
  if (file.size > 5 * 1024 * 1024) return { message: "That file is too big for a lesson pack." };
  const parsed = parseLessonFile(new Uint8Array(await file.arrayBuffer()), file.name);
  if (!parsed.ok) return { message: "That file has some problems:", errors: parsed.errors };
  const form = importForm.safeParse({
    childId: formData.get("childId") || undefined,
    date: formData.get("date") || undefined,
    putOnScreen: formData.get("putOnScreen") || undefined,
    replaceTimetable: formData.get("replaceTimetable") || undefined,
  });
  if (!form.success) return { message: "Choose a child and a real date." };
  const f = form.data;
  const r = await importPack({
    householdId: ctx.householdId,
    userId: ctx.user.id,
    pack: parsed.pack,
    childId: f.childId,
    date: f.date || undefined,
    today: todayIn(ctx.settings.timezone),
    topUp: parsed.topUp,
    replaceTimetable: Boolean(f.replaceTimetable),
  });
  if (!r.ok) return { message: "Couldn't load it:", errors: r.errors };
  if (r.dayId && f.putOnScreen && f.childId) await putOnScreen(f.childId, r.dayId);
  revalidatePath("/app", "layout");
  if (r.dayId) redirect(`/app/teach/${r.dayId}`);
  if (r.objectives) return { ok: true, message: `Curriculum added: ${r.objectives} objectives. Find it under Library.` };
  if (parsed.topUp) return topUpMessage(r);
  if (r.units) {
    const extra = r.unplaced ? ` ${r.unplaced} lessons didn't fit: check the timetable has slots for those subjects and the school year runs long enough.` : "";
    return { ok: !r.unplaced, message: `${r.units} ${r.units === 1 ? "unit" : "units"} (${r.lessons} lessons) added and ${r.placed ?? 0} lessons planned into the calendar.${extra}` };
  }
  return { ok: true, message: `${r.lessons} lessons added to your library.` };
}

function topUpMessage(r: Extract<ImportResult, { ok: true }>): ImportState {
  const count = (n: number) => `${n} ${n === 1 ? "lesson" : "lessons"}`;
  const old = r.alreadyThere ? ` ${count(r.alreadyThere)} ${r.alreadyThere === 1 ? "was" : "were"} already there and left alone.` : "";
  const message = r.lessons ? `${count(r.lessons)} added and planned into the calendar.${old}` : `Nothing new to add.${old}`;
  const late = r.unplaced ? [`${count(r.unplaced)} didn't fit in the calendar. Check the timetable has space for those subjects and the school year is long enough.`] : [];
  return { ok: !late.length, message, errors: [...late, ...(r.notes ?? [])] };
}

export async function setTeacher(dayId: string, fd: FormData) {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return;
  const userId = String(fd.get("teacher") ?? "") || null;
  if (userId) {
    const [m] = await db.select({ id: member.id }).from(member).where(and(eq(member.organizationId, ctx.householdId), eq(member.userId, userId)));
    if (!m) return;
  }
  await withHousehold(ctx.householdId, async (tx) => {
    await tx.update(days).set({ teacherId: userId }).where(eq(days.id, dayId));
    await audit(tx, ctx.householdId, ctx.user.id, "day.teacher", dayId);
  });
  revalidatePath("/app", "layout");
}
