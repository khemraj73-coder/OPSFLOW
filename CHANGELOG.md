# Changelog

## v0.4.0 — 2026-12-29
- दैनिक स्वचालित अपडेट (नयाँ संस्करण जारी)

Notable project changes are recorded here. This is an engineering changelog, not a complete commit history.

## 0.2.0 - 2026-12-20
Release of the delivered operations foundation, web workspace previews and identity/security documentation accumulated on `main`.

### Release verification
- Verified the full CI pipeline locally against PostgreSQL 17: frozen-lockfile install, Prisma schema validation, migration deploy from an empty database, lint, typecheck, all API and web tests, production build, and API/web smoke checks.
- Fixed a cross-browser flexbox warning in the web stylesheet (`align-items: end` changed to `flex-end`).
- Bumped the workspace, API and web package versions to 0.2.0.

### Delivered work
- Added an evidence-based pilot readiness checklist covering product validation, identity/security, live workflows, browser E2E, operations/recovery and go/no-go evidence; outstanding gates remain explicitly unchecked.
- Added permission-guarded tenant role creation with validation, duplicate-name conflicts and transactional audit history.
- Added permission-guarded member and role directory reads plus a read-only permission catalog for organization administrators.
- Added an evidence-based identity-provider shortlist covering hosting regions, B2B features, indicative pricing and OPSFLOW access-token compatibility requirements.
- Added a deployment and backup/restore operations runbook template; production RPO/RTO, backup schedule and restore rehearsal remain deployment-owner decisions (PR #50).
- Added a tenant-scoped audit history endpoint protected by the dedicated `audit:read` permission, with bounded pagination, filters and authorization tests (PR #49).
- Added bounded, case-insensitive search filters to task, handover, incident and notification list APIs (PR #45).
- Hardened API/web HTTP responses with exact-origin CORS allowlisting, baseline security headers, production HSTS and no-store API responses (PR #44).
- Added regression tests for the server-only tenant API client boundary, including organization binding, session expiry, path validation, errors and unauthenticated access (PR #43).
- Added bounded offset pagination and deterministic ordering to task, handover, incident and notification list APIs (PR #42).
- CI now uses read-only repository permissions, frozen lockfile installs and concurrency cancellation; automated lockfile write-back has been removed.

### Web workspace
- Added an organization administration module preview for members, roles and the permission catalog, with six-route CI smoke coverage (PR #65).
- Added an audit trail module preview with `audit:read` activation guidance and CI route smoke coverage (PR #54).
- Extended CI smoke coverage to all six operations module routes, including audit and administration, with unsupported module slugs returning 404.
- Consolidated overview and module previews on a shared server-rendered shell with accessible active navigation and consistent page context.
- Added a server-only tenant API client that accepts only a verified server session, enforces organization scoping and expiry, and disables caching/redirects/ambient credentials.
- Replaced the initial marketing-only landing page with a responsive operations workspace shell.
- Added dedicated task, handover, incident and notification module preview routes with responsive layouts, capability outlines and explicit secure-connection states.
- Added desktop sidebar and mobile navigation, overview metrics placeholders, workflow entry points, connection-status banner and activity empty state.
- Clearly marks the workspace as a preview and does not fabricate tenant metrics or claim live API connectivity.
- Secure organization sign-in and protected data integration remain blocked on completion of issue #24.

### Documentation
- Recorded the 2026-12-20 local pipeline verification in the progress tracker.
- Reconciled README and roadmap with delivered M3/M4 work (PR #25).
- Clarified the distinction between the access-token verifier foundation and complete production login/session lifecycle.

### Digital handover history
- Added tenant-scoped immutable JSONB snapshots for handover submission and acknowledgement.
- Exposed ordered revision history on handover detail; snapshot writes share the state-transition transaction.
- Added reasoned successor handovers for amendments, preserving the source record and its revisions.
- The incoming owner is notified; the successor must complete the normal submit/acknowledge lifecycle.
- Added a database trigger that rejects revision-row updates; retention cascades remain policy-controlled.

### Incident detail APIs
- Added tenant-scoped incident detail reads with ordered corrective actions and corrective-action detail reads with a narrow incident summary.
- Added unit and PostgreSQL HTTP E2E coverage for incident/action detail and status lifecycle.

### Delivered operations API foundation
- Tenant-safe task/work-item APIs with assignment, controlled status transitions, comments and activity history.
- Digital handover APIs with draft creation, item snapshots, submission and per-item acknowledgement.
- Incident and corrective-action APIs with controlled status transitions.
- Tenant-scoped in-app notifications and notification read state.
- Data-backed operations dashboard counts.
- PostgreSQL-backed HTTP E2E workflow covering task ownership and updates through handover acknowledgement and dashboard/notification verification.

### Security
- No development authentication bypass or shared credential was introduced.
- Production login remains disabled until identity-provider selection and the complete OIDC/session lifecycle in issue #24 are implemented and reviewed.
- No production deployment, compliance certification or pilot validation is claimed.

## Previously delivered
- TypeScript monorepo, Next.js web application, NestJS API and GitHub Actions CI.
- PostgreSQL/Prisma tenant foundation with organizations, users, memberships, roles, permissions, sites, departments and locations.
- Provider-neutral principal contract, tenant context decorators and deny-by-default tenant authorization guard.
- Permission catalog, transactional role/membership administration and audit events.
- Tenant-scoped directory read service and PostgreSQL cross-tenant isolation integration tests.
- Master execution prompt: `docs/OPSFLOW_MASTER_EXECUTION_PROMPT.md`.
