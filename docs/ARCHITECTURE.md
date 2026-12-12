# OPSFLOW — Architecture

**Status:** Proposed baseline. Record significant decisions in docs/adr.

## System shape
Start as a modular monolith: Next.js web client, NestJS API, PostgreSQL system of record, optional Redis queues/cache, private object storage. Add mobile after API/web workflows stabilize. Add desktop only when a validated workflow needs it.

## Suggested monorepo
- apps/web — Next.js
- apps/api — NestJS
- apps/mobile — Expo, later
- apps/desktop — Tauri, later
- packages/contracts — API contracts
- packages/validation — shared schemas
- packages/domain — platform-neutral primitives
- packages/ui — shared UI primitives where practical
- packages/config — tooling configuration
- packages/api-client — typed client
- infrastructure — Docker, deployment, monitoring
- docs/adr — architecture decisions

Create packages only when actual code needs them; avoid empty scaffolding.

## Domain modules
Identity & Access, Organization, Workforce, Tasks, Handover, Incidents, Inventory, Assets, Quality, Documents, Notifications, Reporting, Automation and AI. Each owns domain rules and application services.

## Request flow
Client → TLS edge → authentication → verified tenant membership → permission check → input validation → application service → transaction/domain rules → database → audit/outbox → response. Tenant scope must come from authenticated identity and verified membership, not an untrusted client field.

## Consistency
PostgreSQL is authoritative. Use transactions for state changes and related audit/outbox writes. Use constraints and foreign keys. Use optimistic concurrency/version checks for collaborative records. Queue side effects with idempotency and retry policies where required.

## API conventions
Version endpoints (for example /api/v1); consistent pagination; validated request/response schemas; stable error codes and correlation IDs; OpenAPI docs; authorization on every endpoint and object. Do not reveal whether another tenant's record exists.

## Realtime and jobs
Realtime messages are hints; clients must refetch authoritative state. Jobs need retry limits, idempotency and observability. Use queues for scheduled work, reports and integrations where justified.

## Observability and deployment
Structured logs, correlation IDs, latency/error/queue/database metrics, health checks and alerts. Redact secrets. Separate local/test/staging/production credentials and databases. Apply migrations as controlled release steps. Back up database and object storage and regularly test restore.

## Decisions still open
Hosting region/data residency; identity provider; tenant isolation and RLS strategy; Prisma/migration ownership; realtime transport; storage and malware scanning; mobile offline conflict resolution; AI provider and retention.
