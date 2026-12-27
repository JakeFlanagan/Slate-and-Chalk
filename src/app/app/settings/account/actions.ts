"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getSession, memberships } from "@/lib/context";
import { deleteAccount } from "@/lib/households-delete";
import { HOUR, TOO_MANY, withinLimits } from "@/lib/rate-limit";
import { accountSchema } from "@/lib/validation";
import type { FormState } from "@/components/forms";

export async function saveName(_: FormState, fd: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const name = accountSchema.shape.name.safeParse(fd.get("name"));
  if (!name.success) return { message: name.error.issues[0].message };
  await db.update(user).set({ name: name.data }).where(eq(user.id, session.user.id));
  revalidatePath("/app", "layout");
  return { ok: true, message: "Saved." };
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const next = accountSchema.shape.password.safeParse(fd.get("newPassword"));
  if (!next.success) return { message: next.error.issues[0].message };
  if (!(await withinLimits([`password:${session.user.id}`, 10, HOUR]))) return { message: TOO_MANY };
  try {
    await auth.api.changePassword({ body: { currentPassword: String(fd.get("currentPassword") ?? ""), newPassword: next.data, revokeOtherSessions: true }, headers: await headers() });
  } catch {
    return { message: "That isn't your current password." };
  }
  return { ok: true, message: "Password changed. You've been signed out on your other devices." };
}

export async function deleteMyAccount(_: FormState, fd: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (!(await withinLimits([`password:${session.user.id}`, 10, HOUR]))) return { message: TOO_MANY };
  const h = await headers();
  const ok = await auth.api.verifyPassword({ body: { password: String(fd.get("password") ?? "") }, headers: h }).catch(() => null);
  if (!ok?.status) return { message: "That isn't your password." };
  if ((await deleteAccount(session.user.id)) === "owner")
    return { message: "You're the only owner of a household. Delete it first, under Export and delete, or make someone else an owner." };
  redirect("/sign-in");
}

export async function leaveHousehold(): Promise<void> {
  const m = await memberships();
  if (!m?.current || m.current.role === "owner") return;
  await auth.api.leaveOrganization({ body: { organizationId: m.current.householdId }, headers: await headers() });
  revalidatePath("/app", "layout");
  redirect("/app");
}
