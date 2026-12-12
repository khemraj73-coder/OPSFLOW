-- Register a distinct permission for reading organization audit history.
INSERT INTO "permissions" ("id", "key", "description")
VALUES (gen_random_uuid(), 'audit:read', 'View organization audit history')
ON CONFLICT ("key") DO UPDATE
SET "description" = EXCLUDED."description";
