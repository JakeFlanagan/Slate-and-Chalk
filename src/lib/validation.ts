import { z } from "zod";
import { isISODate } from "@/plan/dates";
import { REGION_IDS } from "./regions";
import { THEME_IDS } from "./themes";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const isUuid = (v: unknown): v is string => z.string().uuid().safeParse(v).success;

export const dateField = z.string().refine(isISODate, "Use a real date, like 2027-01-04");

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(10, "Use at least 10 characters").max(200),
});

export const householdSchema = z.object({
  householdName: z.string().trim().min(1, "Give your household a name").max(100),
  region: z.enum(REGION_IDS),
  localAuthority: optionalText(120),
  theme: z.enum(THEME_IDS),
  childName: optionalText(80),
  schoolYear: optionalText(40),
  dateOfBirth: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => !v || isISODate(v), "Use the date picker"),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

export function formObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

export function safeNext(next: unknown, fallback = "/app"): string {
  return typeof next === "string" && /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : fallback;
}
