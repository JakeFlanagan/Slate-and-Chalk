"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { children, councilContacts, letters, policies } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { addDays } from "@/plan/dates";
import { activeKids } from "@/plan/kids";
import { canEdit } from "@/lib/roles";
import { dateField } from "@/lib/validation";
import { fillTemplate, letterTemplate, policyTemplates, str } from "@/guide/content";

async function editor() {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) throw new Error("Viewers can't change policies or letters.");
  return ctx;
}

const names = (list: string[]) => (list.length < 2 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

export async function adoptPolicy(fd: FormData) {
  const ctx = await editor();
  const slug = String(fd.get("slug") ?? "");
  const t = policyTemplates(ctx.settings.region).find((p) => p.slug === slug);
  if (!t) return;
  const id = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const [existing] = await tx.select({ id: policies.id }).from(policies).where(eq(policies.slug, slug));
    if (existing) return existing.id;
    const [row] = await tx
      .insert(policies)
      .values({
        householdId: ctx.householdId,
        slug,
        title: str(t.meta.title),
        bodyMd: fillTemplate(t.body, { child: names(kids.map((k) => k.name)) }).trim(),
      })
      .returning({ id: policies.id });
    await audit(tx, ctx.householdId, ctx.user.id, "policy.start", row.id, { slug });
    return row.id;
  });
  redirect(`/app/guide/policies/${id}`);
}

const policyInput = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  bodyMd: z.string().max(50_000),
  reviewOn: dateField.or(z.literal("")),
  intent: z.enum(["save", "adopt"]),
});

export async function savePolicy(fd: FormData) {
  const ctx = await editor();
  const r = policyInput.safeParse(Object.fromEntries(fd));
  if (!r.success) return;
  const today = todayIn(ctx.settings.timezone);
  await withHousehold(ctx.householdId, async (tx) => {
    const [p] = await tx.select().from(policies).where(eq(policies.id, r.data.id));
    if (!p) return;
    const adopting = r.data.intent === "adopt";
    await tx
      .update(policies)
      .set({
        title: r.data.title,
        bodyMd: r.data.bodyMd,
        adoptedOn: adopting ? today : p.adoptedOn,
        reviewOn: r.data.reviewOn || (adopting ? addDays(today, 365) : p.reviewOn),
        version: adopting && p.adoptedOn ? p.version + 1 : p.version,
        updatedAt: new Date(),
      })
      .where(eq(policies.id, p.id));
    await audit(tx, ctx.householdId, ctx.user.id, adopting ? "policy.adopt" : "policy.save", p.id);
  });
  revalidatePath("/app/guide/policies");
  revalidatePath(`/app/guide/policies/${r.data.id}`);
}

export async function deletePolicy(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx.delete(policies).where(eq(policies.id, id.data)).returning();
    if (row) await audit(tx, ctx.householdId, ctx.user.id, "policy.delete", row.id, { title: row.title });
  });
  redirect("/app/guide/policies");
}

export async function startLetter(fd: FormData) {
  const ctx = await editor();
  const t = letterTemplate(ctx.settings.region, String(fd.get("slug") ?? ""));
  if (!t) return;
  const childId = String(fd.get("childId") ?? "");
  const id = await withHousehold(ctx.householdId, async (tx) => {
    const [child] = childId ? await tx.select().from(children).where(eq(children.id, childId)) : [];
    const values = {
      parent_name: ctx.user.name,
      parent_email: ctx.user.email,
      household: ctx.household?.name,
      local_authority: ctx.settings.region === "northern_ireland" ? "Education Authority" : ctx.settings.localAuthority,
      today: niceDate(todayIn(ctx.settings.timezone), { day: "numeric", month: "long", year: "numeric" }),
      child_name: child?.name,
      child: child?.name,
      child_dob: child?.dateOfBirth ? niceDate(child.dateOfBirth, { day: "numeric", month: "long", year: "numeric" }) : null,
      school_year: child?.schoolYear,
    };
    const [row] = await tx
      .insert(letters)
      .values({
        householdId: ctx.householdId,
        templateSlug: t.slug,
        title: `${str(t.meta.title)}${child ? `: ${child.name}` : ""}`,
        recipient: fillTemplate(str(t.meta.recipient), values),
        bodyMd: fillTemplate(t.body, values).trim(),
      })
      .returning({ id: letters.id });
    await audit(tx, ctx.householdId, ctx.user.id, "letter.start", row.id, { template: t.slug });
    return row.id;
  });
  redirect(`/app/guide/letters/${id}`);
}

const letterInput = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  recipient: z.string().max(300),
  bodyMd: z.string().max(50_000),
  intent: z.enum(["save", "sent"]),
  sentOn: dateField.or(z.literal("")).optional(),
  logIt: z.string().optional(),
});

export async function saveLetter(fd: FormData) {
  const ctx = await editor();
  const r = letterInput.safeParse(Object.fromEntries(fd));
  if (!r.success) return;
  const today = todayIn(ctx.settings.timezone);
  await withHousehold(ctx.householdId, async (tx) => {
    const [l] = await tx.select().from(letters).where(eq(letters.id, r.data.id));
    if (!l) return;
    const sent = r.data.intent === "sent";
    const sentOn = r.data.sentOn || today;
    await tx
      .update(letters)
      .set({ title: r.data.title, recipient: r.data.recipient || null, bodyMd: r.data.bodyMd, status: sent ? "sent" : l.status, sentOn: sent ? sentOn : l.sentOn, updatedAt: new Date() })
      .where(eq(letters.id, l.id));
    if (sent && r.data.logIt) {
      await tx.insert(councilContacts).values({
        householdId: ctx.householdId,
        contactOn: sentOn,
        direction: "out",
        channel: "letter",
        person: r.data.recipient || null,
        summary: `Sent: ${r.data.title}`,
        status: "closed",
      });
    }
    await audit(tx, ctx.householdId, ctx.user.id, sent ? "letter.sent" : "letter.save", l.id);
  });
  revalidatePath("/app/guide/letters");
  revalidatePath(`/app/guide/letters/${r.data.id}`);
}

export async function deleteLetter(fd: FormData) {
  const ctx = await editor();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [row] = await tx.delete(letters).where(eq(letters.id, id.data)).returning();
    if (row) await audit(tx, ctx.householdId, ctx.user.id, "letter.delete", row.id, { title: row.title });
  });
  redirect("/app/guide/letters");
}
