import { children } from "@/db/schema";
import type { Region } from "@/activities/requirements";
import type { ISODate } from "@/plan/dates";
import type { PackChoice } from "./data";
import { schoolYearStarting, yearOf } from "./year";

type Get = (name: string) => string | null | undefined;

export function readChoice(kids: (typeof children.$inferSelect)[], get: Get, region: Region, today: ISODate): PackChoice | null {
  const child = get("child") ? kids.find((k) => k.id === get("child")) : kids[0];
  if (!child) return null;
  const now = schoolYearStarting(today);
  const yearStart = get("start") === String(now + 1) ? now + 1 : now;
  const asked = /^\d{1,2}$/.test(get("year") ?? "") && get("year") !== get("usual") ? Number(get("year")) : NaN;
  const usual = Math.min(11, yearOf(child, today, region) + (yearStart - now));
  return {
    child,
    region,
    today,
    yearStart,
    yearNumber: asked >= 0 && asked <= 11 ? asked : usual,
    termName: get("term")?.slice(0, 60) || null,
    withName: get("name") === "1",
  };
}
