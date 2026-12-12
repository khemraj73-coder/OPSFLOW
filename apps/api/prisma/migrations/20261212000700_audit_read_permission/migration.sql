-- Register the dedicated permission used by the tenant-scoped audit history endpoint.
INSERT INTO "permissions" ("id", "key", "description")
VALUES (gen_random_uuid(), 'audit:read', 'View organization audit events and metadata')
ON CONFLICT ("key") DO UPDATE
SET "description" = EXCLUDED."description";
