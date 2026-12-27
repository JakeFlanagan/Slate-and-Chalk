import { z } from "zod";
import { SUBJECTS } from "@/activities/schema";

export const curriculumPackSchema = z.object({
  pack_version: z.literal(1),
  kind: z.literal("curriculum"),
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/, "use lower-case letters, digits and dashes"),
  name: z.string().trim().min(1).max(120),
  region: z.enum(["england", "wales", "scotland", "northern_ireland"]).optional(),
  version: z.string().max(40).optional(),
  licence: z.string().max(1000).optional(),
  source: z.string().max(300).optional(),
  objectives: z
    .array(
      z.object({
        code: z.string().regex(/^[A-Za-z0-9.-]{1,40}$/, "codes use letters, digits, dots and dashes"),
        subject: z.enum(SUBJECTS),
        stage: z.string().trim().min(1).max(40),
        strand: z.string().trim().max(120).optional(),
        text: z.string().trim().min(1).max(500),
        statutory: z.boolean().default(true),
      }),
    )
    .min(1)
    .max(3000)
    .superRefine((list, ctx) => {
      const seen = new Set<string>();
      list.forEach((o, i) => {
        if (seen.has(o.code)) ctx.addIssue({ code: "custom", path: [i, "code"], message: `code "${o.code}" is used twice` });
        seen.add(o.code);
      });
    }),
});

export type CurriculumPack = z.infer<typeof curriculumPackSchema>;
