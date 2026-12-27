CREATE TABLE "block_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" text NOT NULL,
	"kind" text NOT NULL,
	"subject" text,
	"label" text NOT NULL,
	"minutes" integer NOT NULL,
	"colour" text,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD COLUMN "colour" text;--> statement-breakpoint
ALTER TABLE "block_templates" ADD CONSTRAINT "block_templates_household_id_organization_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;