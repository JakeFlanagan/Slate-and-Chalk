-- One-off: add the "Story and writing" lesson and "Teeth and wash" routine to existing palettes.
SELECT set_config('app.bypass_rls', 'on', true);
--> statement-breakpoint
INSERT INTO "block_templates" ("household_id", "kind", "subject", "label", "minutes", "also_subjects", "sort")
SELECT h.household_id, n.kind, n.subject, n.label, n.minutes, n.also::text[], 200 + n.ord
FROM (SELECT DISTINCT "household_id" FROM "block_templates") h
CROSS JOIN (VALUES
  ('lesson', 'writing', 'Story and writing', 45, '{reading,art}', 1),
  ('routine', NULL, 'Teeth and wash', 15, '{pshe}', 2)
) AS n(kind, subject, label, minutes, also, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM "block_templates" b WHERE b."household_id" = h.household_id AND b."label" = n.label
);
