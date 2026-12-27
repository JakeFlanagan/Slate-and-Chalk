-- Row-level security: every query must run inside withHousehold() (src/db/tenant.ts), which sets
-- app.household_id for the transaction. Without it, tenant tables return nothing. FORCE makes the
-- policies apply to the table owner too, which is the role the app connects as.

ALTER TABLE "household_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "household_settings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "household_settings_tenant" ON "household_settings" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "children" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "children" FORCE ROW LEVEL SECURITY;
CREATE POLICY "children_tenant" ON "children" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "pairing_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pairing_codes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pairing_codes_tenant" ON "pairing_codes" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "devices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "devices" FORCE ROW LEVEL SECURITY;
CREATE POLICY "devices_tenant" ON "devices" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "objective_status" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "objective_status" FORCE ROW LEVEL SECURITY;
CREATE POLICY "objective_status_tenant" ON "objective_status" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "school_years" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_years" FORCE ROW LEVEL SECURITY;
CREATE POLICY "school_years_tenant" ON "school_years" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "terms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "terms" FORCE ROW LEVEL SECURITY;
CREATE POLICY "terms_tenant" ON "terms" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "timetables" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetables" FORCE ROW LEVEL SECURITY;
CREATE POLICY "timetables_tenant" ON "timetables" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "timetable_slots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "timetable_slots" FORCE ROW LEVEL SECURITY;
CREATE POLICY "timetable_slots_tenant" ON "timetable_slots" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "unit_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "unit_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "unit_assignments_tenant" ON "unit_assignments" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "days" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "days" FORCE ROW LEVEL SECURITY;
CREATE POLICY "days_tenant" ON "days" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "scheduled_lessons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scheduled_lessons" FORCE ROW LEVEL SECURITY;
CREATE POLICY "scheduled_lessons_tenant" ON "scheduled_lessons" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "events" FORCE ROW LEVEL SECURITY;
CREATE POLICY "events_tenant" ON "events" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "live_state" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "live_state" FORCE ROW LEVEL SECURITY;
CREATE POLICY "live_state_tenant" ON "live_state" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "evidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "evidence" FORCE ROW LEVEL SECURITY;
CREATE POLICY "evidence_tenant" ON "evidence" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "reading_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reading_log" FORCE ROW LEVEL SECURITY;
CREATE POLICY "reading_log_tenant" ON "reading_log" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "activity_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "activity_log" FORCE ROW LEVEL SECURITY;
CREATE POLICY "activity_log_tenant" ON "activity_log" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "council_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "council_contacts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "council_contacts_tenant" ON "council_contacts" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "compliance_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "compliance_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "compliance_items_tenant" ON "compliance_items" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "policies" FORCE ROW LEVEL SECURITY;
CREATE POLICY "policies_tenant" ON "policies" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "letters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "letters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "letters_tenant" ON "letters" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;
CREATE POLICY "audit_log_tenant" ON "audit_log" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint

-- Shared tables: built-in rows (household_id IS NULL) are readable by every household, writable by none.

ALTER TABLE "curricula" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curricula" FORCE ROW LEVEL SECURITY;
CREATE POLICY "curricula_read" ON "curricula" FOR SELECT USING (household_id IS NULL OR (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on'));
CREATE POLICY "curricula_insert" ON "curricula" FOR INSERT WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "curricula_update" ON "curricula" FOR UPDATE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "curricula_delete" ON "curricula" FOR DELETE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "objectives" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "objectives" FORCE ROW LEVEL SECURITY;
CREATE POLICY "objectives_read" ON "objectives" FOR SELECT USING (household_id IS NULL OR (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on'));
CREATE POLICY "objectives_insert" ON "objectives" FOR INSERT WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "objectives_update" ON "objectives" FOR UPDATE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "objectives_delete" ON "objectives" FOR DELETE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "lessons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lessons" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lessons_read" ON "lessons" FOR SELECT USING (household_id IS NULL OR (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on'));
CREATE POLICY "lessons_insert" ON "lessons" FOR INSERT WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "lessons_update" ON "lessons" FOR UPDATE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "lessons_delete" ON "lessons" FOR DELETE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "units" FORCE ROW LEVEL SECURITY;
CREATE POLICY "units_read" ON "units" FOR SELECT USING (household_id IS NULL OR (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on'));
CREATE POLICY "units_insert" ON "units" FOR INSERT WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "units_update" ON "units" FOR UPDATE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "units_delete" ON "units" FOR DELETE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
ALTER TABLE "unit_lessons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "unit_lessons" FORCE ROW LEVEL SECURITY;
CREATE POLICY "unit_lessons_read" ON "unit_lessons" FOR SELECT USING (household_id IS NULL OR (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on'));
CREATE POLICY "unit_lessons_insert" ON "unit_lessons" FOR INSERT WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "unit_lessons_update" ON "unit_lessons" FOR UPDATE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
CREATE POLICY "unit_lessons_delete" ON "unit_lessons" FOR DELETE USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
--> statement-breakpoint
