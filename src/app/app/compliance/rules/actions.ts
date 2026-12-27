"use server";

import { requireHousehold } from "@/lib/context";
import { HOUR, withinLimits } from "@/lib/rate-limit";
import { canEdit } from "@/lib/roles";
import { checkForUpdates, type UpdateCheck } from "@/official/updates";

export async function checkGovUk(): Promise<UpdateCheck | "wait"> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) throw new Error("Viewers can't check for changes.");
  if (!(await withinLimits([`govuk:${ctx.householdId}`, 10, HOUR]))) return "wait";
  return checkForUpdates(ctx.settings.region);
}
