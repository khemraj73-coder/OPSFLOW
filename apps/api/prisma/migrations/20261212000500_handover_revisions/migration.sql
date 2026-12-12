CREATE TABLE "handover_revisions" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "handover_id" UUID NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "event_type" VARCHAR(40) NOT NULL,
  "reason" TEXT,
  "snapshot" JSONB NOT NULL,
  "actor_membership_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "handover_revisions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "handover_revisions_handover_id_revision_number_key"
  ON "handover_revisions"("handover_id", "revision_number");
CREATE INDEX "handover_revisions_organization_id_handover_id_created_at_idx"
  ON "handover_revisions"("organization_id", "handover_id", "created_at");

ALTER TABLE "handover_revisions" ADD CONSTRAINT "handover_revisions_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "handover_revisions" ADD CONSTRAINT "handover_revisions_handover_id_organization_id_fkey"
  FOREIGN KEY ("handover_id", "organization_id") REFERENCES "handovers"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "handover_revisions" ADD CONSTRAINT "handover_revisions_actor_membership_id_organization_id_fkey"
  FOREIGN KEY ("actor_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
