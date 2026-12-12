# OPSFLOW — Progress Tracker

**Updated:** 2026-12-13  
**Overall estimate:** approximately **25–30% of the planned SaaS product**. This is a rough planning estimate, not a measured KPI.  
**Current focus:** Convert module previews into protected data-backed workflows after the production session lifecycle is approved and implemented.

## Verified and merged foundation

- [x] Product charter, architecture, database, feature, security, AI, roadmap and execution documentation.
- [x] pnpm/Turborepo TypeScript monorepo, Next.js web application and NestJS API.
- [x] CI uses a read-only repository token, frozen lockfile installs and cancels superseded runs.
- [x] Exact-origin CORS allowlisting, API/web security response headers, production HSTS and no-store API responses, verified by automated tests and HTTP smoke checks (PR #44).
- [x] PostgreSQL/Prisma schema, migrations and Docker Compose foundation.
- [x] Organizations, users, memberships, roles, permissions, sites, departments and locations.
- [x] Tenant-safe composite constraints and cross-tenant tests.
- [x] Deny-by-default tenant authorization, active user/membership enforcement and permission-guarded APIs.
- [x] Provider-neutral RS256 `typ=at+jwt` verifier and principal middleware (PR #17).
- [x] Tenant-safe task, assignment, status transition, comment and activity APIs (PR #20).
- [x] Bounded offset pagination and deterministic ordering for task, handover, incident and notification list APIs (PR #42).
- [x] Case-insensitive, tenant-scoped search filters for task, handover, incident and notification lists (PR #45).
- [x] Digital handover draft, item snapshots, submit and per-item acknowledgement APIs (PR #20).
- [x] Incident, corrective-action, in-app notification and dashboard count APIs (PR #21).
- [x] Tenant-scoped incident and corrective-action detail read APIs with narrow parent summary and PostgreSQL HTTP E2E coverage (PR #36 merged after full CI success).
- [x] Tenant-scoped audit history API with dedicated `audit:read` permission, bounded pagination, exact filters and authorization tests (PR #49).
- [x] Permission-guarded member, role and permission-catalog read APIs for organization administration.
- [x] Permission-guarded tenant-scoped role creation API with normalized input, duplicate-name conflict handling and transactional `role.created` audit event (PR #73; merged after PR-head and post-merge `main` CI passed).
- [x] Task/handover detail read APIs and consolidated API documentation (PR #22).
- [x] PostgreSQL-backed HTTP E2E workflow for task → handover → acknowledgement → notification/dashboard verification (PR #22).
- [x] Repository documentation reconciled with delivered M3/M4 work (PR #25; merged after full CI success).

- [x] Record a provisional identity budget and pilot envelope (100–250 MAU; US$50/month identity-only ceiling), with provider pricing caveats and no paid commitment (PR #77 merged; `docs/IDENTITY_PROVIDER_BUDGET.md`).

## In progress

- [x] Responsive workspace shell: navigation, operational overview, metric placeholders, workflow cards, activity empty state and responsive layouts (PR #26 merged after full CI success).
- [x] Add a server-only, tenant-scoped API client boundary that requires a verified server session; actual session resolution remains blocked on issue #24 (PR #31).
- [x] Add regression tests for server-only enforcement, tenant URL binding, expiry, unsafe paths, API errors and missing sessions (PR #43).
- [x] Add a deployment and backup/restore runbook template with explicit RPO/RTO approval gates; no production restore is claimed (PR #50).
- [x] Add tenant-safe search filters to task, handover, incident and notification list APIs (PR #45).
- [ ] Connect dashboard metrics to protected API through a secure server-side session.
- [x] Add dedicated task module preview route and navigation; protected data/actions remain gated on secure sessions.
- [ ] Implement live task list/detail/create/update screens and permission-aware actions.
- [x] Add dedicated handover module preview route with version/amendment capability outline.
- [ ] Implement live handover list/detail/create/add-item/submit/acknowledge screens.
- [x] Add dedicated incident module preview route.
- [ ] Implement live incident and corrective-action screens.
- [x] Add shared accessible module loading and recoverable error states; reduced-motion and focus styles included.
- [x] Add dedicated notification center preview route.
- [x] Add dedicated audit trail module preview and navigation; live events remain gated on `audit:read` and a trusted server session (PR #54).
- [x] Add organization administration preview for members, roles and permissions; live data remains gated on `members:read`/`roles:read` and a trusted session (PR #65).
- [x] Consolidate overview and module pages on a shared responsive shell with accessible active navigation.
- [x] Extend CI smoke tests to request all six module routes, including audit and administration, and verify unsupported module slugs are rejected (PR #34, PR #54; strict static route allowlist in PR #35).
- [ ] Implement live notification inbox and read-state controls.
- [x] Persist tenant-scoped immutable snapshots for handover submission and acknowledgement; expose ordered revision history (PR #27 merged after full CI success).
- [x] Create reasoned successor handovers for amendments; preserve source records, copy item snapshots, notify the incoming owner and require the successor's normal acknowledgement (PR #28 merged after full CI success).
- [x] Reject updates to revision rows with a database trigger; retention-driven deletes remain policy-controlled.
- [ ] Add browser UI for viewing version lineage and initiating amendments.
- [ ] Browser E2E after secure session lifecycle is available.

## Pilot readiness evidence

- [x] Add an evidence-based pilot readiness checklist covering product scope, identity/security, live workflows, browser verification, operations/recovery and go/no-go gates (`docs/PILOT_READINESS_CHECKLIST.md`). This is a checklist only; no pilot gate is claimed complete.

## Milestone status

| Milestone | Status | Evidence / remaining |
|---|---|---|
| M0 Product/repository foundation | Mostly complete | Product scope documented; first-vertical workflow validation remains. |
| M1 Engineering foundation | Substantially complete | CI passes; clean-clone local startup/migration still needs a developer-machine check. |
| M2 Database/tenant foundation | Complete | Tenant schema, constraints and isolation tests merged. |
| M3 Identity/authorization | Foundation complete | RS256 access-token verifier exists; provider selection and full login/session lifecycle remain in issue #24. |
| M4 Core operational workflow | In progress | Tenant-safe task/handover/incident/corrective-action APIs, audit history, detail reads, immutable revisions, successor amendments, search/pagination and module previews, including organization administration, delivered; live workflow screens, secure data integration and browser E2E remain. |
| M5 Pilot readiness | In progress | Search, filters and pagination APIs plus deployment/backup-restore runbook template delivered; restore rehearsal, RPO/RTO approval, full accessibility/usability review, browser E2E, observability and pilot validation remain. |
| M6 Operational depth | Not started | Workforce, shifts, inventory, assets and quality. |
| M7 Mobile/integrations | Not started | Expo/offline workflows and selected integrations. |
| M8 Intelligence/scale | Not started | Permission-aware AI, evaluations, performance and commercial readiness. |

## Security and verification blockers

- Production login remains disabled until issue #24 is complete. A provisional budget and MAU planning envelope are recorded in PR #77; provider selection still requires confirmation of data-residency/privacy fit, enterprise SSO/SCIM scope and a staging access-token/JWKS proof-of-concept.
- Existing verifier accepts RS256 access tokens with `typ=at+jwt`; actual provider profile/JWKS rotation must be confirmed.
- OIDC callback state/nonce/PKCE, secure cookies/server sessions, refresh rotation, logout/revocation, MFA, CSRF, recovery and rate limits remain.
- Do not place access or refresh tokens in browser localStorage/sessionStorage or introduce a development authentication bypass.
- M1 local clean-clone runtime has not been confirmed on the user's machine.
- Audit retention, archive/export and legal deletion policy need jurisdiction/customer decisions.
- Responsive workspace currently contains explicit empty/placeholder states; it does not claim to show live tenant data.

## Next execution sequence

1. Complete the remaining identity decisions and provider-neutral OIDC/session lifecycle in issue #24; evaluate WorkOS AuthKit first in staging, without a paid commitment, and keep protected data disconnected until the token profile and security lifecycle are verified.
2. Build live task, handover, incident and notification screens against the delivered tenant-scoped API contracts.
3. Add browser E2E for the complete authenticated workflow, including revision lineage and acknowledgement.
4. Verify clean-clone local startup, migration and app startup on a developer machine.
5. Complete backup/restore, deployment, observability, security review and pilot acceptance.
6. Expand into workforce, inventory, assets, mobile and permission-aware AI after MVP validation.

## Reporting rules

- A PR is complete only after its current head SHA passes all required CI checks and is merged.
- A visual shell is not a functional data-connected product.
- Never claim local runtime, production authentication, compliance, backup/restore, deployment or pilot validation without direct evidence.
- Do not invent provider choices, retention periods, user validation or operational metrics.
