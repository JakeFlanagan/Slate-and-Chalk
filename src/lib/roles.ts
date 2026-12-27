export const ROLES = {
  owner: { name: "Parent (owner)", blurb: "Everything, including people and deleting the household. Both parents can have this." },
  admin: { name: "Teacher", blurb: "Plan, teach, keep records and change settings." },
  member: { name: "Viewer", blurb: "Can see plans, progress and records, but not change them. Good for grandparents." },
} as const;

export type Role = keyof typeof ROLES;

export function roleName(role: string): string {
  return role
    .split(",")
    .map((r) => ROLES[r.trim() as Role]?.name ?? r)
    .join(", ");
}

export function canEdit(role: string): boolean {
  return role.split(",").some((r) => r.trim() === "owner" || r.trim() === "admin");
}

export function isOwner(role: string): boolean {
  return role.split(",").some((r) => r.trim() === "owner");
}
