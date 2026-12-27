import type { Tx } from "@/db/tenant";
import { auditLog } from "@/db/schema";

export async function audit(
  tx: Tx,
  householdId: string,
  actorUserId: string | null,
  action: string,
  target?: string,
  meta?: Record<string, unknown>,
) {
  await tx.insert(auditLog).values({ householdId, actorUserId, action, target, meta });
}
