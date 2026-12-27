"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { complianceItems, councilContacts } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { dateField, fieldErrors } from "@/lib/validation";
import type { FormState } from "@/components/forms";
import { completeReminder, reopenReminder } from "@/compliance/reminders";

const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .optional()
    .transform((s) => s?.trim() || null);
const fields = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

async function editor() {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) throw new Error("Viewers can't change compliance records.");
  return ctx;
}

const refresh = () => {
  revalidatePath("/app/compliance", "layout");
  revalidatePath("/app");
};

const contactInput = z.object({
  contactOn: dateField,
  direction: z.enum(["in", "out"]),
  channel: z.enum(["email", "letter", "phone", "visit", "meeting", "other"]),
  person: optionalText(200),
  summary: z.string().trim().min(1, "Write a line about what was said").max(2000),
  responseDue: dateField.or(z.literal("")).transform((s) => s || null),
});

export async function addContact(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await editor();
  const r = contactInput.safeParse(fields(fd));
  if (!r.success) return { message: "Check the marked boxes.", errors: fieldErrors(r.error) };
  await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx
      .insert(councilContacts)
      .values({ householdId: ctx.householdId, ...r.data, status: r.data.responseDue ? "open" : "closed" })
      .returning({ id: councilContacts.id });
    await audit(tx, ctx.householdId, ctx.user.id, "council.add", row.id);
  });
  refresh();
  return { ok: true, message: "Added to the log." };
}

export async function setContactStatus(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  const status = z.enum(["open", "closed"]).safeParse(fd.get("status"));
  if (!id.success || !status.success) return;
  await withHousehold(ctx.householdId, (tx) => tx.update(councilContacts).set({ status: status.data }).where(eq(councilContacts.id, id.data)));
  refresh();
}

export async function deleteContact(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx.delete(councilContacts).where(eq(councilContacts.id, id.data)).returning();
    if (row) await audit(tx, ctx.householdId, ctx.user.id, "council.delete", row.id, { contactOn: row.contactOn });
  });
  refresh();
}

const itemInput = z.object({
  title: z.string().trim().min(1, "Say what to remember").max(200),
  dueOn: dateField,
  recurs: z.enum(["none", "termly", "yearly"]),
  notes: optionalText(1000),
});

export async function addItem(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await editor();
  const r = itemInput.safeParse(fields(fd));
  if (!r.success) return { message: "Check the marked boxes.", errors: fieldErrors(r.error) };
  await withHousehold(ctx.householdId, (tx) => tx.insert(complianceItems).values({ householdId: ctx.householdId, ...r.data, kind: "custom", source: "user" }));
  refresh();
  return { ok: true, message: "Reminder added." };
}

export async function completeItem(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  const today = todayIn(ctx.settings.timezone);
  await withHousehold(ctx.householdId, (tx) => completeReminder(tx, id.data, today));
  refresh();
}

export async function reopenItem(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await withHousehold(ctx.householdId, (tx) => reopenReminder(tx, id.data));
  refresh();
}

export async function deleteItem(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx.delete(complianceItems).where(eq(complianceItems.id, id.data)).returning();
    if (row) await audit(tx, ctx.householdId, ctx.user.id, "reminder.delete", row.id, { title: row.title });
  });
  refresh();
}

export async function completeSystem(fd: FormData) {
  const ctx = await editor();
  const r = z.object({ key: z.string().regex(/^(review|annual):[\w -]{1,40}$/), title: z.string().max(200), dueOn: dateField }).safeParse(fields(fd));
  if (!r.success) return;
  await withHousehold(ctx.householdId, (tx) =>
    tx.insert(complianceItems).values({ householdId: ctx.householdId, title: r.data.title, kind: r.data.key, dueOn: r.data.dueOn, doneOn: todayIn(ctx.settings.timezone), source: "system" }),
  );
  refresh();
}
