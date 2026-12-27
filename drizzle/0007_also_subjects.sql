ALTER TABLE "block_templates" ADD COLUMN "also_subjects" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "also_subjects" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD COLUMN "also_subjects" text[] DEFAULT '{}'::text[] NOT NULL;