"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { activityLog, children, evidence, readingLog, reportNotes } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { SUBJECT_IDS } from "@/activities/subjects";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { canEdit } from "@/lib/roles";
import { dateField, fieldErrors } from "@/lib/validation";
import type { FormState } from "@/components/forms";
import { deleteFile } from "@/lib/storage";
import { REVIEW_SECTIONS, WEEK_SECTIONS } from "@/records/report";

const optional = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => s.trim() || null)
    .optional()
    .default("");
const form = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

async function editor() {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) throw new Error("Viewers can't change records.");
  return ctx;
}

async function ownChild(tx: Parameters<Parameters<typeof withHousehold>[1]>[0], childId: string) {
  const [c] = await tx.select({ id: children.id }).from(children).where(eq(children.id, childId));
  return !!c;
}

const readingInput = z.object({
  childId: z.string().uuid(),
  readOn: dateField,
  title: z.string().trim().min(1, "Type the book's title").max(200),
  author: optional(120),
  mode: z.enum(["child", "together", "to_child"]),
  notes: optional(1000),
});

export async function addReading(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await editor();
  const r = readingInput.safeParse(form(fd));
  if (!r.success) return { message: "Check the marked boxes.", errors: fieldErrors(r.error) };
  await withHousehold(ctx.householdId, async (tx) => {
    if (!(await ownChild(tx, r.data.childId))) return;
    await tx.insert(readingLog).values({ householdId: ctx.householdId, ...r.data });
    await audit(tx, ctx.householdId, ctx.user.id, "reading.add", r.data.childId, { title: r.data.title });
  });
  revalidatePath("/app/records/reading");
  return { ok: true, message: `"${r.data.title}" added to the reading log.` };
}

export async function deleteReading(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx.delete(readingLog).where(eq(readingLog.id, id.data)).returning();
    if (row) await audit(tx, ctx.householdId, ctx.user.id, "reading.delete", row.id, { title: row.title });
  });
  revalidatePath("/app/records/reading");
}

const activityInput = z.object({
  childId: z.string().uuid(),
  happenedOn: dateField,
  kind: z.enum(["trip", "club", "social", "physical", "other"]),
  title: z.string().trim().min(1, "Say what you did").max(200),
  minutes: z
    .string()
    .optional()
    .transform((s) => (s && /^\d{1,4}$/.test(s) ? Number(s) : null)),
  notes: optional(1000),
});

export async function addActivity(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await editor();
  const r = activityInput.safeParse(form(fd));
  if (!r.success) return { message: "Check the marked boxes.", errors: fieldErrors(r.error) };
  await withHousehold(ctx.householdId, async (tx) => {
    if (!(await ownChild(tx, r.data.childId))) return;
    await tx.insert(activityLog).values({ householdId: ctx.householdId, ...r.data });
    await audit(tx, ctx.householdId, ctx.user.id, "activity.add", r.data.childId, { title: r.data.title });
  });
  revalidatePath("/app/records/activities");
  return { ok: true, message: `"${r.data.title}" added.` };
}

export async function deleteActivity(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx.delete(activityLog).where(eq(activityLog.id, id.data)).returning();
    if (row) await audit(tx, ctx.householdId, ctx.user.id, "activity.delete", row.id, { title: row.title });
  });
  revalidatePath("/app/records/activities");
}

const evidenceInput = z.object({
  id: z.string().uuid(),
  caption: optional(200),
  subject: z.enum(SUBJECT_IDS as unknown as [string, ...string[]]).or(z.literal("")),
  takenOn: dateField,
});

export async function updateEvidence(fd: FormData) {
  const ctx = await editor();
  const r = evidenceInput.safeParse(form(fd));
  if (!r.success) return;
  await withHousehold(ctx.householdId, (tx) =>
    tx
      .update(evidence)
      .set({ caption: r.data.caption, subject: r.data.subject || null, takenOn: r.data.takenOn })
      .where(eq(evidence.id, r.data.id)),
  );
  revalidatePath("/app/records");
}

export async function deleteEvidence(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  const key = await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx.delete(evidence).where(eq(evidence.id, id.data)).returning();
    if (row) await audit(tx, ctx.householdId, ctx.user.id, "evidence.delete", row.id, { caption: row.caption });
    return row?.storageKey;
  });
  if (key) await deleteFile(key).catch(() => {});
  revalidatePath("/app/records");
}

const SECTION_IDS = new Set<string>([...REVIEW_SECTIONS.map((s) => s.id), ...WEEK_SECTIONS.map((s) => s.id)]);

export async function saveReportNotes(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await editor();
  const f = form(fd);
  const head = z.object({ childId: z.string().uuid(), kind: z.enum(["week", "half_term"]), startsOn: dateField }).safeParse(f);
  if (!head.success) return { message: "That didn't save. Refresh the page and try again." };
  const sections: Record<string, string> = {};
  for (const [k, v] of Object.entries(f)) {
    const id = k.startsWith("section_") ? k.slice(8) : null;
    if (id && SECTION_IDS.has(id) && v.trim()) sections[id] = v.trim().slice(0, 5000);
  }
  await withHousehold(ctx.householdId, async (tx) => {
    if (!(await ownChild(tx, head.data.childId))) return;
    await tx
      .insert(reportNotes)
      .values({ householdId: ctx.householdId, ...head.data, sections })
      .onConflictDoUpdate({ target: [reportNotes.childId, reportNotes.kind, reportNotes.startsOn], set: { sections, updatedAt: new Date() } });
    await audit(tx, ctx.householdId, ctx.user.id, "report.notes", head.data.childId, { kind: head.data.kind, startsOn: head.data.startsOn });
  });
  revalidatePath("/app/records/reports");
  return { ok: true, message: "Notes saved." };
}
