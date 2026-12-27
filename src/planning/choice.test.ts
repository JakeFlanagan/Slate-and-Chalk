import { expect, it } from "vitest";
import type { children } from "@/db/schema";
import { readChoice } from "./choice";

const robin = { id: "robin", schoolYear: "Year 1", dateOfBirth: null } as typeof children.$inferSelect;
const year = (q: Record<string, string>) => readChoice([robin], (k) => q[k], "england", "2026-12-26")!.yearNumber;

it("moves the year group up with the school year, unless another was picked", () => {
  expect(year({})).toBe(1);
  expect(year({ start: "2027" })).toBe(2);
  expect(year({ start: "2027", year: "1", usual: "1" })).toBe(2);
  expect(year({ start: "2027", year: "4", usual: "1" })).toBe(4);
});
