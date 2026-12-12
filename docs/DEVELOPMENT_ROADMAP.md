# OPSFLOW — Development Roadmap

Estimates are planning ranges, not promises. Status reflects merged and verified repository work, not planned work.

## M0 — Product and repository foundation
- [x] Product charter, architecture, database, feature, security, AI and execution documentation
- [x] Master execution prompt and agent instructions
- [ ] Validate first-vertical workflows with users
- [ ] Record remaining architecture decisions
Exit: MVP workflow and pilot assumptions are validated.

## M1 — Engineering foundation
- [x] pnpm/Turborepo TypeScript monorepo
- [x] NestJS API and Next.js web shell
- [x] PostgreSQL, Prisma migrations and Docker Compose
- [x] CI for Prisma, lint, type-check, tests, build and API/Web/module-route smoke checks
- [x] Least-privilege CI token, frozen lockfile installs and superseded-run cancellation
- [ ] Verify clean-clone local install, migrate, API and web startup on a developer machine
Exit: clean clone installs, migrates, runs locally and passes CI.

## M2 — Database and tenant foundation
- [x] Organizations, users, memberships, roles and permissions
- [x] Sites, departments and locations
- [x] Tenant-safe composite constraints and cross-tenant tests
- [x] Audit event foundation and transactional admin audit writes
Exit: tenant data model and isolation foundation verified.

## M3 — Identity and tenant authorization
- [x] Authenticated principal and tenant context contracts
- [x] Deny-by-default tenant guard and permission decorators
- [x] Active user and active membership enforcement
- [x] Protected tenant directory and administration APIs
- [x] HTTP and PostgreSQL authorization tests
- [x] Provider-neutral RS256 `typ=at+jwt` access-token verifier and principal middleware (PR #17)
- [ ] Select provider after data-residency, privacy, deployment and cost requirements are approved
- [ ] Browser/mobile OIDC callback with state, nonce and PKCE
- [ ] Secure session lifecycle, refresh/revocation, logout, MFA, CSRF, recovery and rate limits
Tracking: [production authentication issue #24](https://github.com/khemraj73-coder/OPSFLOW/issues/24). Production login remains disabled until complete.

## M4 — Core operational workflow
- [x] Tenant-safe task creation, assignment and controlled status transitions
- [x] Comments and immutable activity history
- [x] Digital handover draft, item snapshots, submit and item-level acknowledgement
- [x] Incident reporting, status transitions and corrective actions
- [x] Tenant-scoped in-app notifications and read state
- [x] Data-backed operations dashboard counts
- [x] Tenant isolation, permission and audit tests for delivered API paths
- [x] Incident and corrective-action detail reads with PostgreSQL HTTP E2E (PR #36)
- [x] PostgreSQL-backed HTTP E2E for task → handover → acknowledgement → notifications/dashboard
- [x] Responsive workspace shell, loading/error states, shared navigation and strict module route allowlist (PRs #26, #29, #33, #35)
- [x] Audit trail module preview and route smoke coverage (PR #54)
- [x] Organization administration preview for member, role and permission directories (PR #65)
- [ ] Connect protected dashboard data through a secure server-side session
- [ ] Live task, handover, incident, notification and audit screens
- [x] Explicit handover amend/reopen with immutable revision snapshots (PRs #27–#28)
- [ ] Browser-level E2E using completed secure session lifecycle
- [ ] Pilot validation with a real operations team
Tracking: [M4 delivery issue #18](https://github.com/khemraj73-coder/OPSFLOW/issues/18).

## M5 — Pilot readiness
Pilot acceptance gates and required evidence are tracked in [PILOT_READINESS_CHECKLIST.md](./PILOT_READINESS_CHECKLIST.md).
- [ ] Accessibility and usability review
- [x] Tenant-safe search filters and bounded pagination for task, handover, incident and notification APIs (PRs #42, #45)
- [ ] Browser E2E critical journeys
- [x] Deployment and backup/restore runbook template (PR #50); [ ] production backup/restore exercise
- [ ] Observability, alerting and support procedures
- [ ] Pilot feedback, bug triage and rollback plan

## M6 — Operational depth
- [ ] Workforce and shift planning
- [ ] Inventory and shortage workflows
- [ ] Asset register and maintenance
- [ ] Checklists and quality workflows
- [ ] Metric definitions and reporting

## M7 — Mobile and integrations
- [ ] Confirm offline use cases and sync requirements
- [ ] Build Expo mobile app
- [ ] Define conflict resolution, retries and secure local storage
- [ ] Add selected integrations and automation

## M8 — Intelligence and scale
- [ ] Permission-aware AI search and summaries
- [ ] AI evaluation, audit and human approval for consequential actions
- [ ] Performance/capacity tests
- [ ] Security and privacy review
- [ ] Commercial packaging, tenant onboarding and support model

Priorities: P0 security, tenant isolation and data integrity; P1 MVP and pilot blockers; P2 usability/reporting; P3 expansion. Never bypass a critical security blocker to accelerate delivery.
