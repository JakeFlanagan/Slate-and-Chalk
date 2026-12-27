import type { NextRequest } from "next/server";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { deny } from "@/lib/http";
import { HOUR, withinLimits } from "@/lib/rate-limit";
import { activeKids } from "@/plan/kids";
import { readChoice } from "@/planning/choice";
import { gatherPack } from "@/planning/data";
import { buildPack } from "@/planning/pack";
import { yearName } from "@/planning/year";

export async function GET(req: NextRequest) {
  const ctx = await requireHousehold();
  if (!(await withinLimits([`pack:${ctx.householdId}`, 60, HOUR]))) return deny(429, "That's a lot of packs. Try again in an hour.");
  const sp = req.nextUrl.searchParams;
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const choice = readChoice(await activeKids(tx), (k) => sp.get(k), ctx.settings.region, todayIn(ctx.settings.timezone));
    return choice && gatherPack(tx, ctx.householdId, choice);
  });
  if (!data) return deny(404, "not found");
  const name = ["Planning pack", yearName(data.region, data.yearNumber), data.year.label, data.period.name].join(" - ").replace(/[^\w .-]/g, "");
  return new Response(buildPack(data) as unknown as BodyInit, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}.zip"`, "Cache-Control": "no-store" },
  });
}
