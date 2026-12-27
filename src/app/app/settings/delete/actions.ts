"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireHousehold } from "@/lib/context";
import { deleteHousehold } from "@/lib/households-delete";
import { HOUR, TOO_MANY, withinLimits } from "@/lib/rate-limit";
import { isOwner } from "@/lib/roles";
import type { FormState } from "@/components/forms";

export async function deleteHouseholdAction(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireHousehold();
  if (!isOwner(ctx.role)) return { message: "Only the household owner can delete it." };
  if (String(fd.get("confirm") ?? "").trim() !== ctx.household.name) return { message: "Type the household's name exactly as it's shown." };
  if (!(await withinLimits([`password:${ctx.user.id}`, 10, HOUR]))) return { message: TOO_MANY };
  const ok = await auth.api.verifyPassword({ body: { password: String(fd.get("password") ?? "") }, headers: await headers() }).catch(() => null);
  if (!ok?.status) return { message: "That isn't your password." };
  try {
    await deleteHousehold(ctx.householdId);
  } catch (e) {
    console.error("[household] delete failed:", (e as Error).message);
    return { message: "That didn't work, and nothing has been deleted. Try again in a few minutes." };
  }
  redirect("/");
}
