-- Match OperationsService.listWorkItems ordering for tenant-scoped queue reads.
CREATE INDEX "work_items_org_due_created_id_idx"
  ON "work_items" ("organization_id", "due_at" ASC, "created_at" DESC, "id" ASC);
