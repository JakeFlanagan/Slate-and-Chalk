import type { KeyStage } from "@/activities/requirements";
import type { OfficialRule, Source } from "./types";

// Leave out `ks` or `years` when a rule applies to everyone. Reception and P1 count as year 0.
export type Entry = OfficialRule & { ks?: KeyStage[]; years?: number[] };
export type Nation = { legal: Entry[]; stage: Entry[]; sources: Source[] };

export const CHECKED = "2026-12-26";

export const source = (id: string, publisher: string, title: string, url: string): Source => ({ id, title, url, publisher, checkedOn: CHECKED });
