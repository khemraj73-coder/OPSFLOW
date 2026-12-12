ALTER TABLE "handovers"
  ADD COLUMN "parent_handover_id" UUID,
  ADD COLUMN "amendment_reason" TEXT;

CREATE INDEX "handovers_organization_id_parent_handover_id_idx"
  ON "handovers"("organization_id", "parent_handover_id");

ALTER TABLE "handovers" ADD CONSTRAINT "handovers_parent_handover_id_organization_id_fkey"
  FOREIGN KEY ("parent_handover_id", "organization_id")
  REFERENCES "handovers"("id", "organization_id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Revision records cannot be rewritten. Parent/organization retention cascades may still delete history.
CREATE FUNCTION prevent_handover_revision_update() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'handover revision records are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "handover_revisions_immutable_update"
  BEFORE UPDATE ON "handover_revisions"
  FOR EACH ROW EXECUTE FUNCTION prevent_handover_revision_update();
