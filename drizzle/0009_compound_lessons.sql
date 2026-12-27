-- One-off: add the compound lessons to existing block palettes, skipping any a household already has.
SELECT set_config('app.bypass_rls', 'on', true);
--> statement-breakpoint
INSERT INTO "block_templates" ("household_id", "kind", "subject", "label", "minutes", "also_subjects", "sort")
SELECT h.household_id, 'lesson', n.subject, n.label, n.minutes, n.also::text[], 300 + n.ord
FROM (SELECT DISTINCT "household_id" FROM "block_templates") h
CROSS JOIN (VALUES
  ('writing', 'Story and writing', 45, '{reading,art}', 1),
  ('dt', 'Cooking', 60, '{maths,science,pshe,reading}', 2),
  ('science', 'Growing and measuring', 30, '{maths,writing}', 3),
  ('geography', 'Weather watch', 15, '{maths,science}', 4),
  ('geography', 'Map walk', 60, '{pe,science,maths}', 5),
  ('dt', 'Build and test', 45, '{science,maths}', 6),
  ('computing', 'Program me (directions game)', 20, '{maths,pe}', 7),
  ('history', 'Ask a grown-up (then and now)', 30, '{writing,reading}', 8),
  ('re', 'Festival story and craft', 45, '{reading,art,pshe}', 9),
  ('pshe', 'Feelings story', 20, '{reading}', 10),
  ('maths', 'Playing shop', 20, '{pshe}', 11),
  ('music', 'Songs and dance', 20, '{pe}', 12)
) AS n(subject, label, minutes, also, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM "block_templates" b WHERE b."household_id" = h.household_id AND b."label" = n.label
);
