import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { organization, user } from "./auth";

// A new table with a household_id needs row-level security too. See drizzle/0001_rls.sql.

const householdId = () =>
  text("household_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });
const sharedHouseholdId = () => text("household_id").references(() => organization.id, { onDelete: "cascade" });
const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();
const codes = (name: string) => text(name).array().notNull().default(sql`'{}'::text[]`);

export const region = pgEnum("region", ["england", "wales", "scotland", "northern_ireland"]);
export const theme = pgEnum("theme", ["chalkboard", "paper_crayon", "garden_path"]);
export const colorMode = pgEnum("color_mode", ["system", "light", "dark"]);

export const householdSettings = pgTable("household_settings", {
  householdId: text("household_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  region: region("region").notNull().default("england"),
  localAuthority: text("local_authority"),
  theme: theme("theme").notNull().default("chalkboard"),
  colorMode: colorMode("color_mode").notNull().default("system"),
  timezone: text("timezone").notNull().default("Europe/London"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const children = pgTable(
  "children",
  {
    id: id(),
    householdId: householdId(),
    name: text("name").notNull(),
    dateOfBirth: date("date_of_birth"),
    schoolYear: text("school_year"),
    curriculumId: uuid("curriculum_id"),
    theme: theme("theme").notNull().default("chalkboard"),
    colour: text("colour").notNull().default("#e57b9a"),
    activeDayId: uuid("active_day_id").references((): AnyPgColumn => days.id, { onDelete: "set null" }),
    archived: boolean("archived").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("children_household_idx").on(t.householdId)],
);

export const pairingCodes = pgTable("pairing_codes", {
  id: id(),
  householdId: householdId(),
  childId: uuid("child_id")
    .notNull()
    .references(() => children.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdBy: text("created_by"),
  createdAt: createdAt(),
});

export const devices = pgTable("devices", {
  id: id(),
  householdId: householdId(),
  childId: uuid("child_id")
    .notNull()
    .references(() => children.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const curricula = pgTable("curricula", {
  id: id(),
  householdId: sharedHouseholdId(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  region: region("region"),
  source: text("source"),
  licence: text("licence"),
  version: text("version"),
  createdAt: createdAt(),
});

export const objectives = pgTable(
  "objectives",
  {
    id: id(),
    householdId: sharedHouseholdId(),
    curriculumId: uuid("curriculum_id")
      .notNull()
      .references(() => curricula.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    subject: text("subject").notNull(),
    stage: text("stage").notNull(),
    strand: text("strand"),
    text: text("text").notNull(),
    statutory: boolean("statutory").notNull().default(true),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [uniqueIndex("objectives_code_idx").on(t.curriculumId, t.code)],
);

export const objectiveStatus = pgTable(
  "objective_status",
  {
    householdId: householdId(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => objectives.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["not_started", "taught", "secure"] }).notNull().default("not_started"),
    statusOn: date("status_on"),
    note: text("note"),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.childId, t.objectiveId] })],
);

export const lessons = pgTable(
  "lessons",
  {
    id: id(),
    householdId: sharedHouseholdId(),
    subject: text("subject").notNull(),
    title: text("title").notNull(),
    aim: text("aim"),
    needs: text("needs"),
    warmUp: text("warm_up"),
    teacherNotes: jsonb("teacher_notes").$type<string[]>().notNull().default([]),
    activities: jsonb("activities").$type<unknown[]>().notNull().default([]),
    alsoSubjects: codes("also_subjects"),
    objectiveCodes: codes("objective_codes"),
    minutes: integer("minutes"),
    sourcePack: text("source_pack"),
    version: integer("version").notNull().default(1),
    archived: boolean("archived").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("lessons_household_subject_idx").on(t.householdId, t.subject)],
);

export const units = pgTable("units", {
  id: id(),
  householdId: sharedHouseholdId(),
  subject: text("subject").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  objectiveCodes: codes("objective_codes"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const unitLessons = pgTable(
  "unit_lessons",
  {
    householdId: sharedHouseholdId(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.unitId, t.position] })],
);

export const schoolYears = pgTable("school_years", {
  id: id(),
  householdId: householdId(),
  label: text("label").notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
});

export const terms = pgTable("terms", {
  id: id(),
  householdId: householdId(),
  schoolYearId: uuid("school_year_id")
    .notNull()
    .references(() => schoolYears.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["half_term", "term", "holiday"] }).notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const timetables = pgTable("timetables", {
  id: id(),
  householdId: householdId(),
  childId: uuid("child_id")
    .notNull()
    .references(() => children.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  validFrom: date("valid_from"),
  validTo: date("valid_to"),
  dayStart: time("day_start"),
  dayEnd: time("day_end"),
});

export const blockTemplates = pgTable("block_templates", {
  id: id(),
  householdId: householdId(),
  kind: text("kind", { enum: ["lesson", "break", "routine"] }).notNull(),
  subject: text("subject"),
  label: text("label").notNull(),
  minutes: integer("minutes").notNull(),
  colour: text("colour"),
  alsoSubjects: codes("also_subjects"),
  sort: integer("sort").notNull().default(0),
  createdAt: createdAt(),
});

export const timetableSlots = pgTable("timetable_slots", {
  id: id(),
  householdId: householdId(),
  timetableId: uuid("timetable_id")
    .notNull()
    .references(() => timetables.id, { onDelete: "cascade" }),
  weekday: integer("weekday").notNull(), // 1 = Monday
  startsAt: time("starts_at").notNull(),
  minutes: integer("minutes").notNull(),
  kind: text("kind", { enum: ["lesson", "break", "routine"] }).notNull(),
  subject: text("subject"),
  label: text("label"),
  colour: text("colour"),
  alsoSubjects: codes("also_subjects"),
});

export const unitAssignments = pgTable("unit_assignments", {
  id: id(),
  householdId: householdId(),
  childId: uuid("child_id")
    .notNull()
    .references(() => children.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id")
    .notNull()
    .references(() => units.id, { onDelete: "cascade" }),
  termId: uuid("term_id").references(() => terms.id, { onDelete: "set null" }),
  startsOn: date("starts_on").notNull(),
  createdAt: createdAt(),
});

export const days = pgTable(
  "days",
  {
    id: id(),
    householdId: householdId(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    status: text("status", { enum: ["planned", "in_progress", "done", "skipped"] })
      .notNull()
      .default("planned"),
    schedule: jsonb("schedule").$type<{ at: string; label: string; minutes?: number }[]>().notNull().default([]),
    notes: text("notes"),
    teacherId: text("teacher_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("days_child_date_idx").on(t.childId, t.date)],
);

export const scheduledLessons = pgTable(
  "scheduled_lessons",
  {
    id: id(),
    householdId: householdId(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    dayId: uuid("day_id")
      .notNull()
      .references(() => days.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "restrict" }),
    unitAssignmentId: uuid("unit_assignment_id").references(() => unitAssignments.id, { onDelete: "set null" }),
    slotId: uuid("slot_id").references(() => timetableSlots.id, { onDelete: "set null" }),
    startsAt: time("starts_at"),
    position: integer("position").notNull().default(0),
    status: text("status", { enum: ["planned", "done", "skipped", "moved"] }).notNull().default("planned"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>(),
  },
  (t) => [index("scheduled_lessons_day_idx").on(t.dayId, t.position)],
);

export const events = pgTable(
  "events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    householdId: householdId(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    dayId: uuid("day_id").references(() => days.id, { onDelete: "cascade" }),
    scheduledLessonId: uuid("scheduled_lesson_id").references(() => scheduledLessons.id, { onDelete: "set null" }),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    activityId: text("activity_id"),
    kind: text("kind").notNull(), // answer, mark, help, time, mood, written, misspell, done, open
    item: text("item"),
    value: jsonb("value"),
    correct: boolean("correct"),
    help: boolean("help").notNull().default(false),
    by: text("by", { enum: ["child", "teacher"] }).notNull(),
    actorUserId: text("actor_user_id"),
    skill: text("skill"),
    objectiveCodes: codes("objective_codes"),
    parts: text("parts").array(),
    createdAt: createdAt(),
  },
  (t) => [
    index("events_day_idx").on(t.dayId, t.id),
    index("events_child_time_idx").on(t.childId, t.createdAt),
  ],
);

export const liveState = pgTable(
  "live_state",
  {
    householdId: householdId(),
    dayId: uuid("day_id")
      .notNull()
      .references(() => days.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: jsonb("value"),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.dayId, t.key] })],
);

export const evidence = pgTable(
  "evidence",
  {
    id: id(),
    householdId: householdId(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    dayId: uuid("day_id").references(() => days.id, { onDelete: "set null" }),
    scheduledLessonId: uuid("scheduled_lesson_id").references(() => scheduledLessons.id, { onDelete: "set null" }),
    activityId: text("activity_id"),
    kind: text("kind", { enum: ["photo", "drawing", "file", "note"] }).notNull(),
    storageKey: text("storage_key").notNull(),
    mime: text("mime").notNull(),
    bytes: integer("bytes").notNull(),
    caption: text("caption"),
    subject: text("subject"),
    objectiveCodes: codes("objective_codes"),
    takenOn: date("taken_on").notNull(),
    createdBy: text("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("evidence_child_date_idx").on(t.childId, t.takenOn)],
);

export const readingLog = pgTable("reading_log", {
  id: id(),
  householdId: householdId(),
  childId: uuid("child_id")
    .notNull()
    .references(() => children.id, { onDelete: "cascade" }),
  readOn: date("read_on").notNull(),
  title: text("title").notNull(),
  author: text("author"),
  mode: text("mode", { enum: ["child", "together", "to_child"] }).notNull(),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const activityLog = pgTable("activity_log", {
  id: id(),
  householdId: householdId(),
  childId: uuid("child_id").references(() => children.id, { onDelete: "cascade" }),
  happenedOn: date("happened_on").notNull(),
  kind: text("kind", { enum: ["trip", "club", "social", "physical", "other"] }).notNull(),
  title: text("title").notNull(),
  minutes: integer("minutes"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const councilContacts = pgTable("council_contacts", {
  id: id(),
  householdId: householdId(),
  contactOn: date("contact_on").notNull(),
  direction: text("direction", { enum: ["in", "out"] }).notNull(),
  channel: text("channel", { enum: ["email", "letter", "phone", "visit", "meeting", "other"] }).notNull(),
  person: text("person"),
  summary: text("summary").notNull(),
  responseDue: date("response_due"),
  status: text("status", { enum: ["open", "closed"] }).notNull().default("open"),
  createdAt: createdAt(),
});

export const complianceItems = pgTable("compliance_items", {
  id: id(),
  householdId: householdId(),
  title: text("title").notNull(),
  kind: text("kind").notNull(), // review, report, policy, register, custom
  dueOn: date("due_on").notNull(),
  recurs: text("recurs", { enum: ["none", "termly", "yearly"] }).notNull().default("none"),
  doneOn: date("done_on"),
  notes: text("notes"),
  source: text("source", { enum: ["system", "user"] }).notNull().default("user"),
  createdAt: createdAt(),
});

export const policies = pgTable(
  "policies",
  {
    id: id(),
    householdId: householdId(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    bodyMd: text("body_md").notNull(),
    adoptedOn: date("adopted_on"),
    reviewOn: date("review_on"),
    version: integer("version").notNull().default(1),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("policies_slug_idx").on(t.householdId, t.slug)],
);

export const letters = pgTable("letters", {
  id: id(),
  householdId: householdId(),
  templateSlug: text("template_slug").notNull(),
  title: text("title").notNull(),
  recipient: text("recipient"),
  bodyMd: text("body_md").notNull(),
  status: text("status", { enum: ["draft", "sent"] }).notNull().default("draft"),
  sentOn: date("sent_on"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const reportNotes = pgTable(
  "report_notes",
  {
    id: id(),
    householdId: householdId(),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["week", "half_term"] }).notNull(),
    startsOn: date("starts_on").notNull(),
    sections: jsonb("sections").$type<Record<string, string>>().notNull().default({}),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("report_notes_period_idx").on(t.childId, t.kind, t.startsOn)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    householdId: householdId(),
    actorUserId: text("actor_user_id"),
    action: text("action").notNull(),
    target: text("target"),
    meta: jsonb("meta"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_household_time_idx").on(t.householdId, t.createdAt)],
);

// Counts of recent tries (sign-ins, codes), by a hash of what's being counted. Holds nothing
// about a household, so it isn't behind row-level security.
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("rate_limits_reset_idx").on(t.resetAt)],
);

export const TENANT_TABLES = [
  "household_settings",
  "children",
  "pairing_codes",
  "devices",
  "objective_status",
  "school_years",
  "terms",
  "timetables",
  "timetable_slots",
  "block_templates",
  "report_notes",
  "unit_assignments",
  "days",
  "scheduled_lessons",
  "events",
  "live_state",
  "evidence",
  "reading_log",
  "activity_log",
  "council_contacts",
  "compliance_items",
  "policies",
  "letters",
  "audit_log",
] as const;
