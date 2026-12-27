import { asc, eq } from "drizzle-orm";
import { headers as nextHeaders, cookies as nextCookies } from "next/headers";
import { db } from "@/db";
import { children, days, evidence, events, lessons, liveState, member, scheduledLessons } from "@/db/schema";
import { withHousehold, type Tx } from "@/db/tenant";
import { lessonSchema, type Lesson } from "@/activities/schema";
import { auth } from "./auth";
import { DEVICE_COOKIE, deviceFromToken } from "./devices";
import { canEdit } from "./roles";
import { isUuid } from "./validation";

export type DayLesson = Lesson & { lessonId: string; scheduledId: string; status: string; position: number };

export type DayView = {
  id: string;
  date: string;
  status: string;
  schedule: { at: string; label: string; minutes?: number }[];
  notes: string | null;
  child: { id: string; name: string; theme: "chalkboard" | "paper_crayon" | "garden_path"; colour: string };
  lessons: DayLesson[];
};

export type LiveEventRow = {
  id: number;
  lessonId: string | null;
  activityId: string | null;
  kind: string;
  item: string | null;
  value: unknown;
  correct: boolean | null;
  help: boolean;
  by: "child" | "teacher";
  createdAt: string;
};

export type EvidenceRow = {
  id: string;
  scheduledLessonId: string | null;
  activityId: string | null;
  kind: string;
  caption: string | null;
  url: string;
  createdAt: string;
};

export type Snapshot = { events: LiveEventRow[]; state: Record<string, unknown>; evidence: EvidenceRow[] };

export function lessonFields(l: typeof lessons.$inferSelect) {
  return {
    subject: l.subject,
    title: l.title,
    aim: l.aim ?? undefined,
    needs: l.needs ?? undefined,
    warmUp: l.warmUp ?? undefined,
    teacherNotes: l.teacherNotes,
    minutes: l.minutes ?? undefined,
    objectives: l.objectiveCodes,
    also: l.alsoSubjects,
    activities: l.activities,
  };
}

export async function loadDay(tx: Tx, dayId: string): Promise<DayView | null> {
  const [d] = await tx.select().from(days).where(eq(days.id, dayId)).limit(1);
  if (!d) return null;
  const [c] = await tx.select().from(children).where(eq(children.id, d.childId)).limit(1);
  const rows = await tx
    .select({ sl: scheduledLessons, lesson: lessons })
    .from(scheduledLessons)
    .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
    .where(eq(scheduledLessons.dayId, dayId))
    .orderBy(asc(scheduledLessons.position));
  const dayLessons: DayLesson[] = rows.map(({ sl, lesson }) => {
    const parsed = lessonSchema.parse({ ...(sl.snapshot ?? lessonFields(lesson)), startsAt: sl.startsAt?.slice(0, 5) ?? undefined });
    return { ...parsed, lessonId: lesson.id, scheduledId: sl.id, status: sl.status, position: sl.position };
  });
  return {
    id: d.id,
    date: d.date,
    status: d.status,
    schedule: d.schedule,
    notes: d.notes,
    child: { id: c.id, name: c.name, theme: c.theme, colour: c.colour },
    lessons: dayLessons,
  };
}

// The adult's notes stay off the child's screen.
export function forChild(day: DayView): DayView {
  return { ...day, notes: null, lessons: day.lessons.map((l) => ({ ...l, teacherNotes: [], activities: l.activities.map((a) => ({ ...a, teacher: undefined })) })) };
}

export function evidenceUrl(id: string) {
  return `/api/evidence/${id}`;
}

export async function loadSnapshot(tx: Tx, dayId: string): Promise<Snapshot> {
  const ev = await tx.select().from(events).where(eq(events.dayId, dayId)).orderBy(asc(events.id));
  const st = await tx.select().from(liveState).where(eq(liveState.dayId, dayId));
  const evd = await tx.select().from(evidence).where(eq(evidence.dayId, dayId)).orderBy(asc(evidence.createdAt));
  return {
    events: ev.map(toLiveEvent),
    state: Object.fromEntries(st.map((s) => [s.key, s.value])),
    evidence: evd.map(toEvidenceRow),
  };
}

export function toLiveEvent(e: typeof events.$inferSelect): LiveEventRow {
  return {
    id: e.id,
    lessonId: e.lessonId,
    activityId: e.activityId,
    kind: e.kind,
    item: e.item,
    value: e.value,
    correct: e.correct,
    help: e.help,
    by: e.by,
    createdAt: e.createdAt.toISOString(),
  };
}

export function toEvidenceRow(e: typeof evidence.$inferSelect): EvidenceRow {
  return {
    id: e.id,
    scheduledLessonId: e.scheduledLessonId,
    activityId: e.activityId,
    kind: e.kind,
    caption: e.caption,
    url: `${evidenceUrl(e.id)}?v=${e.createdAt.getTime()}`,
    createdAt: e.createdAt.toISOString(),
  };
}

export type DayActor =
  | { type: "teacher"; userId: string; householdId: string; childId: string; canEdit: boolean }
  | { type: "child"; deviceId: string; householdId: string; childId: string };

// Checked against the member table each time, so removing someone takes effect at once.
export async function signedInMember(h: Headers) {
  const session = await auth.api.getSession({ headers: h });
  if (!session) return null;
  const [m] = await db
    .select({ userId: member.userId, householdId: member.organizationId, role: member.role })
    .from(member)
    .where(eq(member.userId, session.user.id))
    .orderBy(asc(member.createdAt))
    .limit(1);
  return m ?? null;
}

// `prefer` is "child" on the child's screen, where a parent may be signed in on the same browser.
export async function dayActor(dayId: string, h?: Headers, deviceToken?: string, prefer: "child" | "teacher" = "teacher"): Promise<DayActor | null> {
  if (!isUuid(dayId)) return null;
  const hdrs = h ?? (await nextHeaders());
  const token = deviceToken ?? (await nextCookies()).get(DEVICE_COOKIE)?.value;

  const asChild = async (): Promise<DayActor | null> => {
    const device = await deviceFromToken(token);
    if (!device) return null;
    const [d] = await withHousehold(device.householdId, (tx) => tx.select({ childId: days.childId }).from(days).where(eq(days.id, dayId)).limit(1));
    return d && d.childId === device.childId ? { type: "child", deviceId: device.deviceId, householdId: device.householdId, childId: device.childId } : null;
  };
  if (prefer === "child") {
    const c = await asChild();
    if (c) return c;
  }

  const m = await signedInMember(hdrs);
  if (m) {
    const [d] = await withHousehold(m.householdId, (tx) => tx.select({ childId: days.childId }).from(days).where(eq(days.id, dayId)).limit(1));
    if (d) return { type: "teacher", userId: m.userId, householdId: m.householdId, childId: d.childId, canEdit: canEdit(m.role) };
  }

  return prefer === "child" ? null : asChild();
}

export function preferredActor(req: { headers: Headers; nextUrl?: URL }): "child" | "teacher" {
  return req.headers.get("x-slate-as") === "child" || req.nextUrl?.searchParams.get("as") === "child" ? "child" : "teacher";
}
