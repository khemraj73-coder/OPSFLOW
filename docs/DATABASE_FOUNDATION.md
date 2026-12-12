# OPSFLOW — Database Foundation

## Current implementation

The initial PostgreSQL schema is in `apps/api/prisma/schema.prisma`; its first migration is versioned under `apps/api/prisma/migrations`.

The foundation currently models:
- Organizations and global user identities.
- Organization memberships with one membership per user per organization.
- Organization-scoped roles, global permission keys, role-permission mappings and membership-role assignments.
- Sites, departments and locations.
- UTC timestamps using PostgreSQL `timestamptz`.

## Tenant boundary enforcement

Tenant-owned child relationships use composite foreign keys containing `organization_id`. For example, a membership-role assignment references both the membership ID and organization ID, and both the role ID and organization ID. This prevents a role from tenant A being attached to a membership in tenant B, even if application code makes a mistake.

Application authorization remains mandatory. Database constraints are defense in depth; they do not replace checking that the authenticated user is an active member of the requested organization. All tenant-scoped service methods must receive an authorized organization context and must scope reads and writes by it.

Global user identity is intentionally separate from organization membership. A user may belong to multiple organizations without sharing tenant-owned operational data.

## Local development

1. Copy `.env.example` to `.env` at the repository root.
2. Start PostgreSQL with `docker compose up -d postgres`.
3. Install workspace dependencies with `pnpm install`.
4. Generate the Prisma client: `pnpm --filter @opsflow/api prisma:generate`.
5. Apply committed migrations: `pnpm --filter @opsflow/api db:migrate:deploy`.
6. Run the API and workspace checks.

For local schema iteration only, use `pnpm --filter @opsflow/api db:migrate:dev`. Review and commit the generated migration; do not edit migrations that have already been applied in shared environments.

## Health endpoints

- `GET /api/v1/health` reports process liveness and does not require PostgreSQL.
- `GET /api/v1/health/ready` checks PostgreSQL and returns HTTP 503 when the database is unavailable.

## Verification

CI starts a clean PostgreSQL 17 service, validates the Prisma schema, generates the client, applies migrations, then runs typecheck, lint and tests. The tenant-isolation integration test attempts to attach a role belonging to one organization to a membership belonging to another and expects the database foreign-key constraint to reject it.

## Deliberate follow-ups

- Add authorization guards and tenant-scoped repository/service patterns before exposing tenant data APIs.
- Evaluate PostgreSQL row-level security after connection-pool and transaction-context behavior is designed and tested.
- Add migration upgrade tests and additional cross-tenant tests for site, department and location references.
- Define production backup, restore, retention and data-residency policies before production deployment.
