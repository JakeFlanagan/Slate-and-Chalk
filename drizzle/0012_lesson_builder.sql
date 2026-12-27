ALTER TABLE "lessons" ADD COLUMN "archived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "scheduled_lessons" ADD COLUMN "snapshot" jsonb;