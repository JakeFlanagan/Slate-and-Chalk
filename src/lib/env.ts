import { z } from "zod";

const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined);

// Copied straight from an example, or typed as one key over and over.
const weakSecret = (s: string) => /change.?me|replace|placeholder|example|your.?secret/i.test(s) || new Set(s).size < 8;

const schema = z
  .object({
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z
      .string()
      .min(32, "must be at least 32 characters. Make one with: openssl rand -hex 32")
      .refine((s) => !weakSecret(s), "is easy to guess. Make one with: openssl rand -hex 32"),
    BETTER_AUTH_URL: z.string().url(),
    STORAGE_DIR: z.string().default("/data/files"),
    SMTP_URL: optional, // smtps://user:password@smtp.example.com
    MAIL_FROM: optional,
    MAIL_DIR: optional, // tests: write emails to this folder instead of sending them
    TRUSTED_PROXIES: z.coerce.number().int().min(0).max(5).default(1),
  })
  .refine((e) => !e.SMTP_URL || e.MAIL_FROM, { path: ["MAIL_FROM"], message: "MAIL_FROM is needed with SMTP_URL" });

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

// Browsers drop secure cookies on plain http, which is how many home servers are reached.
export const overHttps = () => Boolean(process.env.BETTER_AUTH_URL?.startsWith("https:"));
export const mailOn = () => Boolean(process.env.SMTP_URL?.trim() || process.env.MAIL_DIR?.trim());

export function env(): Env {
  if (!cached) cached = schema.parse(process.env);
  return cached;
}
