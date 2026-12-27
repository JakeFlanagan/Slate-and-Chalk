import type { KeyStage, Region } from "@/activities/requirements";
import { england } from "./england";
import type { Entry, Nation } from "./nation";
import { northernIreland } from "./northern-ireland";
import { scotland } from "./scotland";
import type { OfficialRule, Requirements } from "./types";
import { wales } from "./wales";

export const NATIONS: Record<Region, Nation> = { england, wales, scotland, northern_ireland: northernIreland };

// `year` counts as keyStageOf does: Reception and P1 are 0, Year 1 is 1. Without it, every year of the stage is included.
export function requirementsFor(region: Region, ks: KeyStage, year?: number | null): Requirements {
  const nation = NATIONS[region];
  const applies = (e: Entry) => (!e.ks || e.ks.includes(ks)) && (year == null || !e.years || e.years.includes(year));
  const plain = ({ title, text, must, source }: Entry): OfficialRule => ({ title, text, must, source });
  const legal = nation.legal.filter(applies).map(plain);
  const stage = nation.stage.filter(applies).map(plain);
  const used = new Set([...legal, ...stage].map((r) => r.source));
  return { legal, stage, sources: nation.sources.filter((s) => used.has(s.id)) };
}
