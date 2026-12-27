import { and, asc, eq, gte } from "drizzle-orm";
import { days, events } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import type { ProgressEvent } from "./compute";

export async function childEvents(tx: Tx, childId: string, from?: string): Promise<ProgressEvent[]> {
  const rows = await tx
    .select({ e: events, date: days.date })
    .from(events)
    .innerJoin(days, eq(days.id, events.dayId))
    .where(from ? and(eq(events.childId, childId), gte(days.date, from)) : eq(events.childId, childId))
    .orderBy(asc(events.id));
  return rows.map(({ e, date }) => ({
    id: e.id,
    date,
    lessonId: e.lessonId,
    scheduledLessonId: e.scheduledLessonId,
    activityId: e.activityId,
    kind: e.kind,
    item: e.item,
    value: e.value,
    correct: e.correct,
    help: e.help,
    skill: e.skill,
    parts: e.parts,
    createdAt: e.createdAt.toISOString(),
  }));
}

const SKILL_WORDS: Record<string, string> = {
  "phonics.sounds": "Phonics: sounds",
  "phonics.reading-words": "Phonics: reading words",
  "phonics.nonsense-words": "Phonics: alien words",
  "phonics.spelling": "Phonics: spelling",
  "reading.sentences": "Reading sentences",
  "reading.tricky-words": "Tricky (red) words",
  "reading.fluency": "Reading speed",
  "writing.sentences": "Writing sentences",
  "maths.number": "Maths: number",
  "maths.counting": "Maths: counting",
  "maths.counting-objects": "Maths: counting objects",
  "maths.one-more-one-less": "Maths: one more, one less",
  "maths.comparing": "Maths: comparing numbers",
};

export function skillName(skill: string): string {
  if (SKILL_WORDS[skill]) return SKILL_WORDS[skill];
  const [subject, ...rest] = skill.split(".");
  const tail = rest.join(" ").replace(/-/g, " ");
  const head = subject.charAt(0).toUpperCase() + subject.slice(1);
  return tail ? `${head}: ${tail}` : head;
}
