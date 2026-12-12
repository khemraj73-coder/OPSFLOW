# ADR 0001: Tenant isolation in the initial relational schema

- **Status:** Accepted for the initial foundation
- **Date:** 2026-12-12

## Context

OPSFLOW is a multi-tenant operations platform. A tenant boundary failure could expose or mutate another organization's operational data. Application-only filtering is not sufficient as the sole control.

## Decision

Use a shared PostgreSQL database and shared schema initially. Store `organization_id` on tenant-owned records. Add composite unique keys and composite foreign keys so relationships between tenant-owned records must use the same organization ID. Keep global user identity separate from organization membership. Require application-level authorization for every tenant operation.

## Consequences

- Referential integrity blocks important cross-tenant relationship mistakes at the database layer.
- Queries still require explicit organization scoping; foreign keys do not prevent an unscoped read.
- PostgreSQL RLS remains a possible additional defense, but is deferred until safe transaction-local tenant context and connection-pool behavior are specified.
- Dedicated databases or schemas can be considered later for customers with contractual isolation or residency needs.
