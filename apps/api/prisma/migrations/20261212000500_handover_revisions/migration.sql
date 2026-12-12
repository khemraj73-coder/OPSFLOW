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

-- Preserve a baseline snapshot for handovers that existed before revision tracking.
INSERT INTO "handover_revisions" (
  "id", "organization_id", "handover_id", "revision_number", "event_type",
  "snapshot", "actor_membership_id", "created_at"
)
SELECT
  gen_random_uuid(),
  h."organization_id",
  h."id",
  1,
  h."status",
  jsonb_build_object(
    'reference', h."reference",
    'title', h."title",
    'summary', h."summary",
    'outgoingMembershipId', h."outgoing_membership_id",
    'incomingMembershipId', h."incoming_membership_id",
    'status', h."status",
    'submittedAt', h."submitted_at",
    'acknowledgedAt', h."acknowledged_at",
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', hi."id",
        'workItemId', hi."work_item_id",
        'ownerMembershipId', hi."owner_membership_id",
        'titleSnapshot', hi."title_snapshot",
        'statusSnapshot', hi."status_snapshot",
        'prioritySnapshot', hi."priority_snapshot",
        'exceptionDescription', hi."exception_description",
        'acknowledgementStatus', hi."acknowledgement_status",
        'incomingNote', hi."incoming_note",
        'acknowledgedAt', hi."acknowledged_at"
      ) ORDER BY hi."created_at")
      FROM "handover_items" hi
      WHERE hi."handover_id" = h."id"
        AND hi."organization_id" = h."organization_id"
    ), '[]'::jsonb)
  ),
  CASE WHEN h."status" = 'acknowledged'
    THEN h."incoming_membership_id"
    ELSE h."outgoing_membership_id"
  END,
  COALESCE(h."acknowledged_at", h."submitted_at", h."updated_at")
FROM "handovers" h
WHERE h."status" IN ('submitted', 'acknowledged');
