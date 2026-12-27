"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { children, curricula, objectiveStatus, objectives } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";

const statusInput = z.enum(["not_started", "taught", "secure"]);

export async function setObjectiveStatus(childId: string, objectiveId: string, status: string): Promise<{ error?: string }> {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return { error: "Viewers can't change the tracker." };
  const s = statusInput.safeParse(status);
  if (!s.success) return { error: "Unknown status." };
  await withHousehold(ctx.householdId, async (tx) => {
    const [c] = await tx.select({ id: children.id }).from(children).where(eq(children.id, childId));
    const [o] = await tx.select({ id: objectives.id }).from(objectives).where(eq(objectives.id, objectiveId));
    if (!c || !o) return;
    await tx
      .insert(objectiveStatus)
      .values({ householdId: ctx.householdId, childId, objectiveId, status: s.data, statusOn: todayIn(ctx.settings.timezone) })
      .onConflictDoUpdate({
        target: [objectiveStatus.childId, objectiveStatus.objectiveId],
        set: { status: s.data, statusOn: todayIn(ctx.settings.timezone), updatedAt: new Date() },
      });
    await audit(tx, ctx.householdId, ctx.user.id, "objective.status", objectiveId, { childId, status: s.data });
  });
  revalidatePath("/app/progress/curriculum");
  return {};
}

export async function setChildCurriculum(childId: string, curriculumId: string) {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [c] = await tx.select({ id: curricula.id }).from(curricula).where(eq(curricula.id, curriculumId));
    if (c) await tx.update(children).set({ curriculumId }).where(eq(children.id, childId));
  });
  revalidatePath("/app/progress/curriculum");
}
