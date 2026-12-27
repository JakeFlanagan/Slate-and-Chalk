-- Row-level security for report notes, as for every household table (see 0001_rls.sql).
ALTER TABLE "report_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "report_notes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "report_notes_tenant" ON "report_notes" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
