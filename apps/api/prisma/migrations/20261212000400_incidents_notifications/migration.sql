CREATE TABLE "incidents" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "reference" VARCHAR(40) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "category" VARCHAR(80) NOT NULL,
  "severity" VARCHAR(24) NOT NULL DEFAULT 'medium',
  "status" VARCHAR(32) NOT NULL DEFAULT 'open',
  "site_id" UUID,
  "department_id" UUID,
  "occurred_at" TIMESTAMPTZ(6),
  "reported_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reporter_membership_id" UUID NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "corrective_actions" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "incident_id" UUID NOT NULL,
  "owner_membership_id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "status" VARCHAR(24) NOT NULL DEFAULT 'open',
  "due_at" TIMESTAMPTZ(6),
  "completed_at" TIMESTAMPTZ(6),
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "corrective_actions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notifications" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "recipient_membership_id" UUID NOT NULL,
  "type" VARCHAR(80) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "body" VARCHAR(500) NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "read_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "incidents_id_organization_id_key" ON "incidents"("id", "organization_id");
CREATE UNIQUE INDEX "incidents_organization_id_reference_key" ON "incidents"("organization_id", "reference");
CREATE INDEX "incidents_organization_id_status_created_at_idx" ON "incidents"("organization_id", "status", "created_at");
CREATE INDEX "incidents_organization_id_severity_status_idx" ON "incidents"("organization_id", "severity", "status");
CREATE INDEX "incidents_organization_id_site_id_status_idx" ON "incidents"("organization_id", "site_id", "status");

CREATE INDEX "corrective_actions_organization_id_status_due_at_idx" ON "corrective_actions"("organization_id", "status", "due_at");
CREATE INDEX "corrective_actions_organization_id_incident_id_idx" ON "corrective_actions"("organization_id", "incident_id");

CREATE INDEX "notifications_organization_id_recipient_membership_id_read_at_created_at_idx"
ON "notifications"("organization_id", "recipient_membership_id", "read_at", "created_at");

ALTER TABLE "incidents" ADD CONSTRAINT "incidents_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_site_id_organization_id_fkey"
  FOREIGN KEY ("site_id", "organization_id") REFERENCES "sites"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_department_id_organization_id_fkey"
  FOREIGN KEY ("department_id", "organization_id") REFERENCES "departments"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_reporter_membership_id_organization_id_fkey"
  FOREIGN KEY ("reporter_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_incident_id_organization_id_fkey"
  FOREIGN KEY ("incident_id", "organization_id") REFERENCES "incidents"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "corrective_actions" ADD CONSTRAINT "corrective_actions_owner_membership_id_organization_id_fkey"
  FOREIGN KEY ("owner_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_membership_id_organization_id_fkey"
  FOREIGN KEY ("recipient_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
