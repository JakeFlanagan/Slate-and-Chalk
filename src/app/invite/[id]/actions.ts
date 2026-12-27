"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth";
import { auth } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user as users } from "@/db/schema";
import { getSession } from "@/lib/context";
import { HOUR, TOO_MANY, clientIp, withinLimits } from "@/lib/rate-limit";
import { acceptInvitation, findInvitation } from "@/lib/invitations";
import { accountSchema, fieldErrors, formObject } from "@/lib/validation";
import type { FormState } from "@/components/forms";

export async function acceptAsSignedIn(inviteId: string): Promise<void> {
  const session = await getSession();
  if (!session) redirect(`/sign-in?next=/invite/${inviteId}`);
  await acceptInvitation(inviteId, session.user);
  redirect("/app");
}

export async function createAccountAndAccept(inviteId: string, _: FormState, formData: FormData): Promise<FormState> {
  const found = await findInvitation(inviteId);
  if (found.state !== "ok") return { message: "This invitation can't be used any more." };
  const parsed = accountSchema.safeParse({ ...formObject(formData), email: found.invite.email });
  if (!parsed.success) return { message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  const h = await headers();
  if (!(await withinLimits([`signup:${clientIp(h)}`, 10, HOUR]))) return { message: TOO_MANY };
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email));
  if (existing) return { message: "You already have an account with this email. Sign in below to join." };
  let user: { id: string; email: string };
  try {
    const res = await auth.api.signUpEmail({ body: { ...parsed.data, callbackURL: "/app" }, headers: h });
    user = res.user;
  } catch (e) {
    return { message: e instanceof APIError ? e.message : "Could not create the account." };
  }
  await acceptInvitation(inviteId, user);
  redirect("/app");
}
