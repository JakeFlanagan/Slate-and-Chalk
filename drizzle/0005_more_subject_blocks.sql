-- One-off: give households that already have a block palette the newer subject blocks
-- (RE, computing, design and technology, PSHE), unless they already have one for that subject.
SELECT set_config('app.bypass_rls', 'on', true);
--> statement-breakpoint
INSERT INTO "block_templates" ("household_id", "kind", "subject", "label", "minutes", "sort")
SELECT h.household_id, 'lesson', n.subject, n.label, n.minutes, 100 + n.ord
FROM (SELECT DISTINCT "household_id" FROM "block_templates") h
CROSS JOIN (VALUES ('re', 'RE', 30, 1), ('computing', 'Computing', 30, 2), ('dt', 'Design and technology', 45, 3), ('pshe', 'PSHE', 20, 4)) AS n(subject, label, minutes, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM "block_templates" b WHERE b."household_id" = h.household_id AND b."subject" = n.subject
);
