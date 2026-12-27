"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { user as users } from "@/db/schema";
import { auth } from "@/lib/auth";
import { createHousehold, userCount } from "@/lib/households";
import { accountSchema, fieldErrors, formObject, householdSchema } from "@/lib/validation";
import type { FormState } from "@/components/forms";

export async function setupAction(_: FormState, formData: FormData): Promise<FormState> {
  // One at a time, so two people can't both become the first owner.
  const problem = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('slate-setup'))`);
    return setUp(formData);
  });
  if (problem) return problem;
  redirect("/app");
}

async function setUp(formData: FormData): Promise<FormState | null> {
  if ((await userCount()) > 0) {
    return { message: "This install is already set up. Sign in instead." };
  }
  const raw = formObject(formData);
  const account = accountSchema.safeParse(raw);
  const household = householdSchema.safeParse(raw);
  if (!account.success || !household.success) {
    return {
      message: "Check the highlighted fields.",
      errors: { ...(account.success ? {} : fieldErrors(account.error)), ...(household.success ? {} : fieldErrors(household.error)) },
    };
  }
  let userId: string;
  try {
    const res = await auth.api.signUpEmail({ body: account.data, headers: await headers() });
    userId = res.user.id;
  } catch (e) {
    return { message: e instanceof APIError ? e.message : "Could not create the account." };
  }
  const h = household.data;
  try {
    await createHousehold({
      userId,
      name: h.householdName,
      region: h.region,
      localAuthority: h.localAuthority,
      theme: h.theme,
      child: h.childName ? { name: h.childName, schoolYear: h.schoolYear, dateOfBirth: h.dateOfBirth } : undefined,
    });
  } catch (e) {
    await db.delete(users).where(eq(users.id, userId));
    throw e;
  }
  return null;
}
