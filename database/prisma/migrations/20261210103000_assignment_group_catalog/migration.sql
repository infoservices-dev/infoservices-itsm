INSERT INTO "assignment_groups" ("id", "name", "description", "isActive", "updatedAt")
SELECT gen_random_uuid(), v.name, v.name || ' assignment group', true, CURRENT_TIMESTAMP
FROM (
  VALUES
    ('Change Advisory'),
    ('Server'),
    ('Network'),
    ('Database'),
    ('Backup'),
    ('Infrastructure'),
    ('Security'),
    ('Assert & Admin'),
    ('Service Desk')
) AS v(name)
WHERE NOT EXISTS (
  SELECT 1 FROM "assignment_groups" existing WHERE existing."name" = v.name
);
