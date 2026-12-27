"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { HOUR, MINUTE, TOO_MANY, clearLimit, clientIp, withinLimits } from "@/lib/rate-limit";
import { formObject, safeNext } from "@/lib/validation";
import type { FormState } from "@/components/forms";

const schema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1), next: z.string().optional() });

export async function signInAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(formObject(formData));
  if (!parsed.success) return { message: "Enter your email and password." };
  const h = await headers();
  const ip = clientIp(h);
  const guesses = `signin:${ip}:${parsed.data.email}`;
  if (!(await withinLimits([guesses, 10, 15 * MINUTE], [`signin:${ip}`, 60, 15 * MINUTE], [`signin:${parsed.data.email}`, 100, HOUR])))
    return { message: TOO_MANY };
  try {
    await auth.api.signInEmail({ body: { email: parsed.data.email, password: parsed.data.password, callbackURL: safeNext(parsed.data.next) }, headers: h });
  } catch (e) {
    return { message: e instanceof APIError ? "That email and password don't match." : "Could not sign in. Try again." };
  }
  await clearLimit(guesses);
  redirect(safeNext(parsed.data.next));
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/sign-in");
}
