import { yearOf as officialYear, type KeyStage, type Region } from "@/activities/requirements";
import { toDate, type ISODate } from "@/plan/dates";

// Years are counted the English way: 0 is Reception, 1 is Year 1.
export function yearOf(child: { schoolYear: string | null; dateOfBirth: string | null }, today: ISODate, region?: Region): number {
  return clamp(officialYear(child, region, toDate(today)) ?? 1);
}

const clamp = (n: number) => Math.max(0, Math.min(11, n));

export function yearName(region: Region, n: number): string {
  if (region === "scotland") return n <= 6 ? `P${n + 1}` : `S${n - 6}`;
  if (region === "northern_ireland") return n <= 6 ? `P${n + 1}` : `Year ${n + 1}`;
  return n === 0 ? "Reception" : `Year ${n}`;
}

export function stageOfYear(n: number): KeyStage {
  return n <= 0 ? "eyfs" : n <= 2 ? "ks1" : n <= 6 ? "ks2" : n <= 9 ? "ks3" : "ks4";
}

export function agesIn(n: number): string {
  return `${n + 4} to ${n + 5}`;
}

export function schoolYearStarting(today: ISODate): number {
  return Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
}

export function stageIsForYear(stage: string, n: number): boolean {
  if (/reception/i.test(stage)) return n === 0;
  const m = [...stage.matchAll(/\d+/g)].map((x) => Number(x[0]));
  if (!/year/i.test(stage) || !m.length) return true;
  return n >= Math.min(...m) && n <= Math.max(...m);
}

export const shortDay = (d: ISODate) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`)).replace(",", "");
export const monthName = (d: ISODate) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

// Each nation groups its years differently, so these follow each nation's own ages.
export function stageInNation(region: string | null, n: number): string | null {
  if (region === "scotland") return n === 0 ? "Early" : n <= 3 ? "First" : n <= 6 ? "Second" : n <= 8 ? "Third" : "Fourth";
  if (region === "wales") return `Progression step ${n === 0 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : n <= 9 ? 4 : 5}`;
  if (region === "northern_ireland") return n <= 1 ? "Foundation Stage" : n <= 3 ? "Key Stage 1" : n <= 6 ? "Key Stage 2" : "Key Stage 3";
  return null;
}
