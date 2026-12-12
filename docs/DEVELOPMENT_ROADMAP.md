# OPSFLOW — Development Roadmap

Estimates are planning ranges, not promises. Milestone numbering in this document is authoritative; issue numbers may differ. Status reflects merged and verified repository work, not planned work.

## M0 — Product and repository foundation
- [x] Private repository and product charter
- [x] Architecture, database, feature, security, AI and execution-plan documents
- [x] Master execution prompt and agent instructions
- [ ] Validate first-vertical workflows with users
- [ ] Record remaining architecture decisions
Exit: MVP workflow and first pilot assumptions are validated.

## M1 — Engineering foundation
- [x] pnpm/Turborepo TypeScript monorepo
- [x] Formatting, lint and strict type-check
- [x] NestJS API and Next.js web shell
- [x] PostgreSQL, Prisma migrations and Docker Compose
- [x] CI for Prisma, lint, type-check, tests, build and API/Web smoke checks
- [x] Environment template and secret-handling baseline
- [ ] Verify clean-clone local install, migrate, API and web startup on a developer machine
Exit: clean clone installs, migrates, runs locally and passes CI.

## M2 — Database and tenant foundation
- [x] Organizations, users, memberships, roles and permissions
- [x] Sites, departments and locations
- [x] Tenant-safe composite constraints
- [x] Cross-tenant database integration tests
- [x] Audit event foundation and transactional admin audit writes
Exit: tenant data model and isolation foundation verified.

## M3 — Identity and tenant authorization
- [x] Authenticated principal and tenant context contracts
- [x] Deny-by-default tenant guard and permission decorators
- [x] Active user and active membership enforcement
- [x] Protected tenant directory APIs
- [x] Permission-guarded role and membership administration APIs
- [x] HTTP and PostgreSQL authorization tests
- [x] Provider-neutral RS256 `typ=at+jwt` access-token verifier and principal middleware (PR #17)
- [ ] Select provider after data-residency, privacy, deployment and cost requirements are known
- [ ] Validate provider-specific access-token profile and JWKS rotation
- [ ] Browser/mobile OIDC callback with state, nonce and PKCE
- [ ] Session lifecycle, refresh/revocation, logout, MFA, CSRF, recovery and rate limits
Tracking: [production authentication issue #24](https://github.com/khemraj73-coder/OPSFLOW/issues/24). Production login remains disabled until this work is complete.
Exit: trusted identity is established before tenant authorization; no production login bypass exists.

## M4 — Core operational workflow (MVP vertical slice)
- [x] Tenant-safe task/work-item creation, assignment and controlled status transitions
- [x] Comments and immutable activity history
- [x] Digital handover draft, item snapshots, submit and item-level acknowledgement
- [x] Incident reporting, status transitions and corrective actions
- [x] Tenant-scoped in-app notifications and read state
- [x] Data-backed operations dashboard counts
- [x] Tenant isolation, permission and audit tests for delivered API paths
- [x] PostgreSQL-backed HTTP E2E for task → handover → acknowledgement → notifications/dashboard
- [ ] Responsive task, handover, incident, notification and dashboard screens
- [ ] Explicit handover amend/reopen flow with immutable revision snapshots
- [ ] Browser-level E2E using the completed secure session lifecycle
- [ ] Notification delivery beyond in-app (email/push/scheduled reminders)
- [ ] Pilot validation with a real operations team
Tracking: [M4 delivery issue #18](https://github.com/khemraj73-coder/OPSFLOW/issues/18). The backend API slice is delivered; M4 overall is still in progress.
Exit: a real operations team can complete and audit the end-to-end workflow.

## M5 — Pilot readiness
- [ ] Responsive UI, search, filters and pagination
- [ ] Accessibility and usability review
- [ ] E2E critical journey tests
- [ ] Backup/restore exercise and deployment runbook
- [ ] Observability, alerting and support procedures
- [ ] Pilot feedback, bug triage and rollback plan
Exit: limited pilot can operate with support and a tested rollback.

## M6 — Operational depth
- [ ] Workforce and shift planning
- [ ] Inventory and shortage workflows
- [ ] Asset register and maintenance
- [ ] Checklists and quality/corrective actions
- [ ] Metric definitions and reporting

## M7 — Mobile and integrations
- [ ] Confirm offline use cases and sync requirements
- [ ] Build Expo mobile app
- [ ] Define conflict resolution, retries and secure local storage
- [ ] Add selected integrations and automation
- [ ] Desktop only if validated need exists

## M8 — Intelligence and scale
- [ ] Permission-aware AI search and summaries
- [ ] AI evaluation, audit and human approval for consequential actions
- [ ] Performance/capacity tests
- [ ] Security and privacy review
- [ ] Commercial packaging, tenant onboarding and support model

Priorities: P0 security, tenant isolation and data integrity; P1 MVP and pilot blockers; P2 usability/reporting; P3 expansion. Do not advance with critical security blockers open.
