import type { NextRequest } from "next/server";
import { strToU8, zipSync, type Zippable } from "fflate";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { deny } from "@/lib/http";
import { readFileBytes } from "@/lib/storage";
import { activeKids } from "@/plan/kids";
import { loadYears } from "@/plan/planner";
import { evidenceNames, reportFileName, reportMarkdown } from "@/records/markdown";
import { reportPeriod } from "@/records/periods";
import { buildReport } from "@/records/report";

export async function GET(req: NextRequest) {
  const ctx = await requireHousehold();
  const sp = req.nextUrl.searchParams;
  const kind = sp.get("kind") === "half_term" ? "half_term" : "week";
  const result = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = kids.find((k) => k.id === sp.get("child"));
    if (!child) return null;
    const period = reportPeriod(kind, sp.get("from"), todayIn(ctx.settings.timezone), await loadYears(tx));
    if (!period) return null;
    return buildReport(tx, { kind, child, ...period });
  });
  if (!result) return deny(404, "not found");
  const names = evidenceNames(result.evidence);
  const files: Zippable = { [reportFileName(result)]: strToU8(reportMarkdown(result, names)) };
  for (const e of result.evidence) {
    const bytes = await readFileBytes(e.storageKey).catch(() => null);
    if (bytes) files[`Evidence/${names.get(e.id)}`] = [new Uint8Array(bytes), { level: 0 }];
  }
  const zip = zipSync(files);
  const base = reportFileName(result).replace(/\.md$/, "");
  return new Response(zip as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${base.replace(/[^\w .-]/g, "")}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
