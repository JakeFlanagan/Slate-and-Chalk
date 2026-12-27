import type { KeyStage } from "@/activities/requirements";
import { unitSchema, type UnitInput } from "@/activities/schema";
import type { UnitDraft } from "./examples/build";
import { EYFS_UNITS } from "./examples/eyfs";
import { KS1_UNITS } from "./examples/ks1";
import { KS2_UNITS } from "./examples/ks2";
import { KS3_UNITS } from "./examples/ks3";
import { KS4_UNITS } from "./examples/ks4";

const UNITS: Record<KeyStage, UnitDraft[]> = { eyfs: EYFS_UNITS, ks1: KS1_UNITS, ks2: KS2_UNITS, ks3: KS3_UNITS, ks4: KS4_UNITS };

export function exampleUnits(ks: KeyStage): UnitInput[] {
  return UNITS[ks].map((u) => unitSchema.parse(u));
}
