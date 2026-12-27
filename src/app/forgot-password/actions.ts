"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { mailOn } from "@/lib/env";
import { HOUR, TOO_MANY, clientIp, withinLimits } from "@/lib/rate-limit";
import type { FormState } from "@/components/forms";

export async function forgotPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!email.success) return { message: "Enter your email address." };
  const h = await headers();
  if (!(await withinLimits([`reset:${clientIp(h)}`, 20, HOUR], [`reset:${email.data}`, 5, HOUR]))) return { message: TOO_MANY };
  await auth.api.requestPasswordReset({ body: { email: email.data, redirectTo: "/reset-password" }, headers: h }).catch(() => {});
  // The same answer whether or not there's an account.
  if (!mailOn()) return { ok: true, message: "This server doesn't send email. If there's an account with that address, the link is in the server's log: ask whoever runs it." };
  return { ok: true, message: "If there's an account with that address, a link is on its way. It works for an hour." };
}
