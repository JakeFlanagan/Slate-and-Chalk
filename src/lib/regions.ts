export const REGIONS = [
  { id: "england", name: "England", authorityLabel: "Local authority" },
  { id: "wales", name: "Wales", authorityLabel: "Local authority" },
  { id: "scotland", name: "Scotland", authorityLabel: "Local authority" },
  { id: "northern_ireland", name: "Northern Ireland", authorityLabel: "Education Authority region" },
] as const;

export type RegionId = (typeof REGIONS)[number]["id"];
export const REGION_IDS = REGIONS.map((r) => r.id) as [RegionId, ...RegionId[]];

export function regionName(id: RegionId): string {
  return REGIONS.find((r) => r.id === id)?.name ?? id;
}
