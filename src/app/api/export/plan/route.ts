import type { NextRequest } from "next/server";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { deny } from "@/lib/http";
import { HOUR, withinLimits } from "@/lib/rate-limit";
import { loadYears } from "@/plan/planner";
import { LEVELS, STAGES, readyPlan } from "@/plans/ready";
import { planWorkbook } from "@/plans/workbook";

export async function GET(req: NextRequest) {
  const ctx = await requireHousehold();
  if (!(await withinLimits([`pack:${ctx.householdId}`, 60, HOUR]))) return deny(429, "That's a lot of downloads. Try again in an hour.");
  const stage = STAGES.find((s) => s.id === req.nextUrl.searchParams.get("year"));
  const level = LEVELS.find((l) => l.id === req.nextUrl.searchParams.get("level"));
  if (!stage || !level) return deny(404, "not found");
  const years = await withHousehold(ctx.householdId, (tx) => loadYears(tx));
  const book = planWorkbook(readyPlan(stage.id, level.id, todayIn(ctx.settings.timezone), years, true));
  return new Response(book as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${stage.name} - ${level.name}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
