"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { HOUR, TOO_MANY, clientIp, withinLimits } from "@/lib/rate-limit";
import { accountSchema } from "@/lib/validation";
import type { FormState } from "@/components/forms";

export async function resetPasswordAction(token: string, _: FormState, formData: FormData): Promise<FormState> {
  const password = accountSchema.shape.password.safeParse(formData.get("password"));
  if (!password.success) return { message: password.error.issues[0].message };
  const h = await headers();
  if (!(await withinLimits([`reset-try:${clientIp(h)}`, 20, HOUR]))) return { message: TOO_MANY };
  try {
    await auth.api.resetPassword({ body: { newPassword: password.data, token }, headers: h });
  } catch {
    return { message: "This link has expired or been used. Ask for a new one." };
  }
  redirect("/sign-in?reset=1");
}
