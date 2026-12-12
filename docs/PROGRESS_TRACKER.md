# OPSFLOW — Progress Tracker

**Updated:** 2026-12-12  
**Overall estimate:** approximately **20–25% of the planned SaaS product**. This is a planning estimate, not a measured delivery metric. The engineering and tenant-data foundations are substantially implemented; the core operational workflows and all later product modules remain largely unbuilt.  
**Current focus:** M4 — finish operational workflow UI and end-to-end acceptance (issue #18).

## Verified repository work

- [x] Private repository, product charter, architecture, database, feature, security, AI and execution-plan documentation.
- [x] pnpm workspace, Turborepo, Next.js web shell and NestJS API.
- [x] CI provisions PostgreSQL, validates/generates Prisma, migrates database, typechecks, lints, tests, builds and smoke-tests API/Web.
- [x] Prisma organization, user, membership, role, permission, site, department and location models with tenant-safe composite constraints.
- [x] Tenant authorization principal/context contracts, deny-by-default guard and permission decorators.
- [x] Guard requires active internal User and active organization Membership.
- [x] Tenant-scoped directory reads and protected sites/departments/locations APIs.
- [x] Real HTTP authorization tests for directory routes and cross-tenant denial.
- [x] Tenant-validated role assignment, role permission replacement and membership status changes with transactional audit events.
- [x] Permission-guarded tenant administration APIs (PR #14).
- [x] HTTP tests for role assignment, permission enforcement and invalid membership status (PR #15; merged after CI success).
- [x] PostgreSQL-backed test proving a suspended User cannot access a tenant despite active Membership (PR #16; merged after full CI success).
- [x] Identity-provider selection criteria and security verification plan documented; no vendor selected.
- [x] Master execution prompt saved at `docs/OPSFLOW_MASTER_EXECUTION_PROMPT.md`.
- [x] Interim audit retention/lifecycle framework documented; legal retention duration intentionally remains undecided.
- [x] Provider-neutral OIDC RS256 access-token verifier and principal middleware (PR #17 merged after full CI success).
- [ ] Provider-specific interoperability confirmation after the actual identity provider and token profile are selected.
- [x] M4 tenant-safe work item and digital handover API foundation (PR #20 merged after full CI success).
- [x] M4 incident, corrective-action, notification and dashboard APIs (PR #21 merged after full CI success).
- [x] M4 task/handover detail read APIs, consolidated operations API reference and full PostgreSQL-backed API workflow E2E test (PR #22 merged after full CI success).

## Milestone status

| Milestone | Status | Notes |
|---|---|---|
| M0 Product/repository foundation | Mostly complete | First-vertical workflow validation and final ADR decisions remain. |
| M1 Engineering foundation | Substantially complete | CI runtime checks pass; clean-clone local developer runtime still needs manual verification. |
| M2 Database/tenant foundation | Complete | Core tenant schema, constraints and isolation tests merged. |
| M3 Identity/authorization | Foundation complete | PR #17 merged with provider-neutral RS256 `at+jwt` verifier and trusted principal middleware. Production provider selection and full login/session lifecycle are tracked separately in [issue #24](https://github.com/khemraj73-coder/OPSFLOW/issues/24). |
| M4 Core operational workflow | Backend API slice complete; UI/pilot work in progress | PR #20–#22 deliver tenant-safe task, handover, incident, corrective-action, notification and dashboard APIs plus full PostgreSQL-backed HTTP workflow E2E. Responsive UI, handover amendments/reopen, browser E2E and pilot validation remain. |
| M5 Pilot readiness | Not started | Responsive UX, E2E, backup/restore, deployment runbook and pilot validation. |
| M6 Operational depth | Not started | Workforce, shifts, inventory, shortages, assets and quality. |
| M7 Mobile/integrations | Not started | Expo app, offline/sync design and selected integrations. |
| M8 Intelligence/scale | Not started | Permission-aware AI, evaluations, performance, security and commercial packaging. |

## Current open blockers and limitations

- Identity provider remains unselected because deployment region, data residency, privacy, enterprise SSO needs and budget have not been supplied/approved. Production authentication is tracked in issue #24 and must remain disabled until that work is complete.
- PR #17 verifier currently targets RS256 access tokens with `typ=at+jwt`; the selected provider must be confirmed to support this exact profile, or a separate provider-specific adapter is needed.
- Browser/mobile login callback, state/nonce/PKCE, refresh-token rotation, logout/revocation, MFA, CSRF, recovery and authentication rate limiting are not complete.
- Production authentication must remain disabled until provider-specific integration and the full session/security lifecycle are implemented and tested.
- M1 clean-clone local startup and migration have not been manually verified on a developer machine. CI smoke tests do not substitute for that check.
- Audit events currently have an organization cascade-delete relationship; retention, archive/export and legal deletion policy need an explicit customer/jurisdiction decision before production compliance claims.
- M4 backend API slice is complete and covered by full CI plus a PostgreSQL-backed HTTP workflow E2E test. M4 overall is not complete: responsive UI, handover amendments/reopen, browser-level E2E, notification delivery beyond in-app and pilot validation remain.

## Next execution sequence

1. Complete PR #17 verifier review and CI; merge only if the tested head SHA is current and every CI step passes.
2. Re-run and record main CI after merges; refresh this tracker.
3. Keep production login disabled and complete issue #24 only after identity-provider requirements are decided; do not invent a vendor or security policy.
4. Validate local development setup with a clean clone and Docker Compose on a developer machine; close M1 only after evidence.
5. Complete M4 incident/notification/dashboard APIs, then build responsive task/handover screens.
6. Complete the vertical-slice workflow: task/issue → owner → work updates → digital handover → acknowledgement → closure, including audit history and tenant tests.
7. Extend the same foundation into incident/corrective actions, notifications and a data-backed operations dashboard.
8. Continue into M5–M8 only after the MVP workflow is tested end to end.

## Reporting rules

- A PR is not complete until its current head has a successful full CI run and is merged.
- A milestone is not complete merely because its scaffold or documentation exists.
- Never mark local runtime, production authentication, compliance, backup/restore or deployment as verified without direct evidence.
- Do not invent user validation, identity-provider choices, retention periods, or operational metrics.
