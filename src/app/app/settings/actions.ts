"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { APIError } from "better-auth";
import { z } from "zod";
import { db } from "@/db";
import { children, householdSettings, member, organization } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { auth } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { sendMail } from "@/lib/mail";
import { HOUR, withinLimits } from "@/lib/rate-limit";
import { REGION_IDS } from "@/lib/regions";
import { canEdit, isOwner } from "@/lib/roles";
import { THEME_IDS } from "@/lib/themes";
import { fieldErrors, formObject } from "@/lib/validation";
import { isISODate } from "@/plan/dates";
import type { FormState } from "@/components/forms";

const blankToNull = (v: string | undefined) => (v && v.trim() ? v.trim() : null);

const householdForm = z.object({
  householdName: z.string().trim().min(1, "Give your household a name").max(100),
  region: z.enum(REGION_IDS),
  localAuthority: z.string().max(120).optional(),
  theme: z.enum(THEME_IDS),
  colorMode: z.enum(["system", "light", "dark"]),
});

export async function saveHousehold(_: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return { message: "Viewers can't change settings." };
  const parsed = householdForm.safeParse(formObject(formData));
  if (!parsed.success) return { message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  await db.update(organization).set({ name: d.householdName }).where(eq(organization.id, ctx.householdId));
  await withHousehold(ctx.householdId, async (tx) => {
    await tx
      .update(householdSettings)
      .set({ region: d.region, localAuthority: blankToNull(d.localAuthority), theme: d.theme, colorMode: d.colorMode })
      .where(eq(householdSettings.householdId, ctx.householdId));
    await audit(tx, ctx.householdId, ctx.user.id, "household.updated", ctx.householdId, { region: d.region, theme: d.theme });
  });
  revalidatePath("/app", "layout");
  return { ok: true, message: "Saved." };
}

const childForm = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Enter a name").max(80),
  schoolYear: z.string().max(40).optional(),
  dateOfBirth: z
    .string()
    .optional()
    .refine((v) => !v || isISODate(v), "Use the date picker"),
  theme: z.enum(THEME_IDS),
  colour: z.string().regex(/^#[0-9a-f]{6}$/i),
});

export async function saveChild(_: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return { message: "Viewers can't change settings." };
  const raw = formObject(formData);
  const parsed = childForm.safeParse({ ...raw, id: raw.id || undefined });
  if (!parsed.success) return { message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const values = {
    name: d.name,
    schoolYear: blankToNull(d.schoolYear),
    dateOfBirth: blankToNull(d.dateOfBirth),
    theme: d.theme,
    colour: d.colour,
  };
  await withHousehold(ctx.householdId, async (tx) => {
    if (d.id) {
      await tx.update(children).set(values).where(eq(children.id, d.id));
      await audit(tx, ctx.householdId, ctx.user.id, "child.updated", d.id);
    } else {
      const [c] = await tx.insert(children).values({ ...values, householdId: ctx.householdId }).returning({ id: children.id });
      await audit(tx, ctx.householdId, ctx.user.id, "child.added", c.id);
    }
  });
  revalidatePath("/app", "layout");
  return { ok: true, message: d.id ? "Saved." : `${d.name} added.` };
}

export async function archiveChild(childId: string, archived: boolean): Promise<void> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return;
  await withHousehold(ctx.householdId, async (tx) => {
    await tx.update(children).set({ archived }).where(and(eq(children.id, childId)));
    await audit(tx, ctx.householdId, ctx.user.id, archived ? "child.archived" : "child.restored", childId);
  });
  revalidatePath("/app", "layout");
}

const inviteForm = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["admin", "member"]),
});

export async function invitePerson(_: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireHousehold();
  if (!isOwner(ctx.role)) return { message: "Only the household owner can invite people." };
  const parsed = inviteForm.safeParse(formObject(formData));
  if (!parsed.success) return { message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  let sent = false;
  try {
    if (!(await withinLimits([`invite:${ctx.householdId}`, 20, 24 * HOUR]))) return { message: "That's a lot of invitations for one day. Try again tomorrow." };
    const inv = await auth.api.createInvitation({
      body: { email: parsed.data.email, role: parsed.data.role, organizationId: ctx.householdId },
      headers: await headers(),
    });
    await withHousehold(ctx.householdId, (tx) =>
      audit(tx, ctx.householdId, ctx.user.id, "member.invited", inv.id, { email: parsed.data.email, role: parsed.data.role }),
    );
    sent = await sendMail({
      to: parsed.data.email,
      subject: `${ctx.user.name} invited you to ${ctx.household.name}`,
      lines: [
        `${ctx.user.name} has invited you to join ${ctx.household.name} on Slate & Chalk, where they plan and keep records of their children's home education.`,
        "The link works once, for seven days. If you weren't expecting it, you can ignore this email.",
      ],
      button: { label: "Join the household", url: `${process.env.BETTER_AUTH_URL}/invite/${inv.id}` },
    });
  } catch (e) {
    return { message: e instanceof APIError ? e.message : "Could not create the invitation." };
  }
  revalidatePath("/app/settings");
  return { ok: true, message: sent ? `Invitation sent to ${parsed.data.email}.` : "Invitation created. Copy its link below and send it to them." };
}

export async function cancelInvite(invitationId: string): Promise<void> {
  const ctx = await requireHousehold();
  if (!isOwner(ctx.role)) return;
  await auth.api.cancelInvitation({ body: { invitationId }, headers: await headers() });
  revalidatePath("/app/settings");
}

// Two parents can both be owners. You can't change your own role, so there's always one left.
export async function changeRole(memberId: string, fd: FormData): Promise<void> {
  const ctx = await requireHousehold();
  const role = z.enum(["owner", "admin", "member"]).safeParse(fd.get("role"));
  if (!isOwner(ctx.role) || !role.success) return;
  const [m] = await db.select({ userId: member.userId }).from(member).where(and(eq(member.id, memberId), eq(member.organizationId, ctx.householdId)));
  if (!m || m.userId === ctx.user.id) return;
  await auth.api.updateMemberRole({ body: { memberId, role: role.data, organizationId: ctx.householdId }, headers: await headers() });
  await withHousehold(ctx.householdId, (tx) => audit(tx, ctx.householdId, ctx.user.id, "member.role", m.userId, { role: role.data }));
  revalidatePath("/app/settings");
}

export async function removePerson(memberId: string): Promise<void> {
  const ctx = await requireHousehold();
  if (!isOwner(ctx.role)) return;
  await auth.api.removeMember({ body: { memberIdOrEmail: memberId, organizationId: ctx.householdId }, headers: await headers() });
  await withHousehold(ctx.householdId, (tx) => audit(tx, ctx.householdId, ctx.user.id, "member.removed", memberId));
  revalidatePath("/app/settings");
}
