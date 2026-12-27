import { count, eq, isNull } from "drizzle-orm";
import { children, devices, lessons, schoolYears, timetableSlots, units } from "@/db/schema";
import type { Tx } from "@/db/tenant";

export const HIDE_SETUP = "slate_setup_hidden";

export type SetupStep = { id: string; label: string; why: string; button: string; href: string; done: boolean };

export async function setupSteps(tx: Tx): Promise<SetupStep[]> {
  const [kids] = await tx.select({ n: count() }).from(children).where(eq(children.archived, false));
  const [years] = await tx.select({ n: count() }).from(schoolYears);
  const [slots] = await tx.select({ n: count() }).from(timetableSlots);
  const [topics] = await tx.select({ n: count() }).from(units);
  const [made] = await tx.select({ n: count() }).from(lessons);
  const [screens] = await tx.select({ n: count() }).from(devices).where(isNull(devices.revokedAt));
  return [
    { id: "child", label: "Add your child", why: "Their age and school year decide which goals and advice you see.", button: "Add a child", href: "/app/settings#children", done: kids.n > 0 },
    {
      id: "year",
      label: "Set the school year and holidays",
      why: "So lessons only land on days you want to teach. One button fills in the usual dates, and you can change any of them.",
      button: "Set the school year",
      href: "/app/plan/year",
      done: years.n > 0,
    },
    {
      id: "timetable",
      label: "Make a weekly timetable",
      why: "It says which subject happens when. Start from the suggested week and change what doesn't suit you.",
      button: "Make the timetable",
      href: "/app/plan/timetable",
      done: slots.n > 0,
    },
    {
      id: "plan",
      label: "Plan your lessons",
      why: "Pick a ready-made year of lessons, or download a planning pack and write your own. You can change any of it later.",
      button: "See the ready-made plans",
      href: "/app/plan/ready",
      done: topics.n > 0 || made.n > 0,
    },
    {
      id: "lesson",
      label: "Make your first lesson",
      why: "One short lesson is enough to see how it all works. You can try it out before your child sees it.",
      button: "Make a lesson",
      href: "/app/library/lessons/new",
      done: made.n > 0,
    },
    {
      id: "screen",
      label: "Pair your child's screen",
      why: "Pairing links their tablet, laptop or phone to yours. They see the lesson on theirs and you follow along on yours.",
      button: "Pair a screen",
      href: "/app/teach",
      done: screens.n > 0,
    },
  ];
}
