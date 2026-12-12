CREATE TABLE "work_items" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "reference" VARCHAR(40) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "category" VARCHAR(80),
  "priority" VARCHAR(24) NOT NULL DEFAULT 'normal',
  "status" VARCHAR(32) NOT NULL DEFAULT 'open',
  "created_by_membership_id" UUID NOT NULL,
  "assigned_to_membership_id" UUID,
  "due_at" TIMESTAMPTZ(6),
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "work_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "work_item_comments" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "work_item_id" UUID NOT NULL,
  "author_membership_id" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "work_item_comments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "work_item_activities" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "work_item_id" UUID NOT NULL,
  "actor_membership_id" UUID NOT NULL,
  "action" VARCHAR(80) NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "work_item_activities_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "handovers" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "reference" VARCHAR(40) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "summary" TEXT,
  "status" VARCHAR(32) NOT NULL DEFAULT 'draft',
  "outgoing_membership_id" UUID NOT NULL,
  "incoming_membership_id" UUID,
  "submitted_at" TIMESTAMPTZ(6),
  "acknowledged_at" TIMESTAMPTZ(6),
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "handovers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "handover_items" (
  "id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "handover_id" UUID NOT NULL,
  "work_item_id" UUID NOT NULL,
  "owner_membership_id" UUID NOT NULL,
  "title_snapshot" VARCHAR(200) NOT NULL,
  "status_snapshot" VARCHAR(32) NOT NULL,
  "priority_snapshot" VARCHAR(24) NOT NULL,
  "exception_description" TEXT,
  "acknowledgement_status" VARCHAR(24) NOT NULL DEFAULT 'pending',
  "incoming_note" TEXT,
  "acknowledged_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "handover_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "work_items_id_organization_id_key" ON "work_items"("id", "organization_id");
CREATE UNIQUE INDEX "work_items_organization_id_reference_key" ON "work_items"("organization_id", "reference");
CREATE INDEX "work_items_organization_id_status_created_at_idx" ON "work_items"("organization_id", "status", "created_at");
CREATE INDEX "work_items_organization_id_assigned_to_membership_id_status_idx" ON "work_items"("organization_id", "assigned_to_membership_id", "status");
CREATE INDEX "work_items_organization_id_due_at_idx" ON "work_items"("organization_id", "due_at");

CREATE INDEX "work_item_comments_organization_id_work_item_id_created_at_idx" ON "work_item_comments"("organization_id", "work_item_id", "created_at");
CREATE INDEX "work_item_activities_organization_id_work_item_id_created_at_idx" ON "work_item_activities"("organization_id", "work_item_id", "created_at");

CREATE UNIQUE INDEX "handovers_id_organization_id_key" ON "handovers"("id", "organization_id");
CREATE UNIQUE INDEX "handovers_organization_id_reference_key" ON "handovers"("organization_id", "reference");
CREATE INDEX "handovers_organization_id_status_created_at_idx" ON "handovers"("organization_id", "status", "created_at");
CREATE INDEX "handovers_organization_id_incoming_membership_id_status_idx" ON "handovers"("organization_id", "incoming_membership_id", "status");

CREATE INDEX "handover_items_organization_id_handover_id_idx" ON "handover_items"("organization_id", "handover_id");
CREATE INDEX "handover_items_organization_id_work_item_id_idx" ON "handover_items"("organization_id", "work_item_id");

ALTER TABLE "work_items" ADD CONSTRAINT "work_items_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_created_by_membership_id_organization_id_fkey"
  FOREIGN KEY ("created_by_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_assigned_to_membership_id_organization_id_fkey"
  FOREIGN KEY ("assigned_to_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "work_item_comments" ADD CONSTRAINT "work_item_comments_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_item_comments" ADD CONSTRAINT "work_item_comments_work_item_id_organization_id_fkey"
  FOREIGN KEY ("work_item_id", "organization_id") REFERENCES "work_items"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_item_comments" ADD CONSTRAINT "work_item_comments_author_membership_id_organization_id_fkey"
  FOREIGN KEY ("author_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "work_item_activities" ADD CONSTRAINT "work_item_activities_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_item_activities" ADD CONSTRAINT "work_item_activities_work_item_id_organization_id_fkey"
  FOREIGN KEY ("work_item_id", "organization_id") REFERENCES "work_items"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_item_activities" ADD CONSTRAINT "work_item_activities_actor_membership_id_organization_id_fkey"
  FOREIGN KEY ("actor_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "handovers" ADD CONSTRAINT "handovers_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_outgoing_membership_id_organization_id_fkey"
  FOREIGN KEY ("outgoing_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_incoming_membership_id_organization_id_fkey"
  FOREIGN KEY ("incoming_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "handover_items" ADD CONSTRAINT "handover_items_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "handover_items" ADD CONSTRAINT "handover_items_handover_id_organization_id_fkey"
  FOREIGN KEY ("handover_id", "organization_id") REFERENCES "handovers"("id", "organization_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "handover_items" ADD CONSTRAINT "handover_items_work_item_id_organization_id_fkey"
  FOREIGN KEY ("work_item_id", "organization_id") REFERENCES "work_items"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "handover_items" ADD CONSTRAINT "handover_items_owner_membership_id_organization_id_fkey"
  FOREIGN KEY ("owner_membership_id", "organization_id") REFERENCES "organization_memberships"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;
