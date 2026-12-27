-- Row-level security for block templates, as for every household table (see 0001_rls.sql).
ALTER TABLE "block_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "block_templates" FORCE ROW LEVEL SECURITY;
CREATE POLICY "block_templates_tenant" ON "block_templates" USING (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on') WITH CHECK (household_id = current_setting('app.household_id', true) OR current_setting('app.bypass_rls', true) = 'on');
