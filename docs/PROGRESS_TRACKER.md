# OPSFLOW — Progress Tracker

**Updated:** 2026-12-20  
**Current direction:** Simplified MVP first. The product scope was reset in [SIMPLE_MVP_SCOPE.md](./SIMPLE_MVP_SCOPE.md) and tracked in [issue #82](https://github.com/khemraj73-coder/OPSFLOW/issues/82).

## Current verified foundation
- [x] TypeScript pnpm/Turborepo monorepo with Next.js web and NestJS API.
- [x] PostgreSQL/Prisma schema and migration foundation.
- [x] Organizations, memberships, roles, permissions, sites, departments and locations.
- [x] Tenant-scoped authorization and cross-tenant tests.
- [x] Core APIs for tasks, handovers, incidents, corrective actions, notifications and dashboard counts.
- [x] Handover snapshots, submission, acknowledgement and successor revision foundation.
- [x] Audit history and tenant-scoped administration read APIs.
- [x] Responsive workspace shell and module preview routes.
- [x] CI pipeline for database validation/migrations, lint, typecheck, tests, build and API/Web smoke checks.

## Latest local verification (2026-12-20)
- `pnpm install --frozen-lockfile`, Prisma schema validation and all seven migrations applied to an empty PostgreSQL 17 database.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (23 API suites / 213 tests and 16 web tests) and `pnpm build` passed.
- API and web production servers started and passed the health, security-header, CORS and module-route smoke checks.
- Docker Compose was not available in that environment; PostgreSQL 17 was run locally instead of `docker compose`. The documented Compose startup path was therefore not exercised.

## Important current limitation
The web workspace is still primarily a preview. Dashboard metrics are placeholders, and the task, handover, incident and notification pages are not yet connected to live persisted records. Production sign-in/session lifecycle is not complete. Do not represent the product as production-ready.

## Simple MVP remaining work
- [ ] Agree and implement a simple secure sign-in/session approach for demo/staging; no fake authentication.
- [ ] Live task list, create, detail, assignment, status update and comments.
- [ ] Live handover create, submit, acknowledge and revision history.
- [ ] Live incident report, assignment, progress and resolution.
- [ ] Dashboard cards connected to persisted data.
- [ ] Basic in-app notification inbox/read state.
- [ ] Phone/desktop usability review and browser E2E for critical journeys.
- [ ] Clean-clone local startup and migration verification.
- [ ] Before real operational use: production auth/security review, hosting decision, backup/restore exercise and pilot approval.

## Deferred until after MVP feedback
Enterprise SSO/SAML/SCIM; advanced identity lifecycle; workflow automation builders; advanced analytics; AI; native mobile/offline sync; inventory, assets and workforce planning; partner portals; broad integrations; multi-region deployment.

## Milestone status
| Milestone | Status | Notes |
|---|---|---|
| Engineering/database foundation | Substantially complete | CI and core API foundation exist; the full pipeline passed locally on 2026-12-20 against PostgreSQL 17, but the documented Docker Compose path and clean-clone verification remain. |
| Core operational API | Foundation delivered | Core APIs exist; live web workflows remain. |
| Simple MVP web experience | In progress | Screens are previews, not live data-connected workflows. |
| Secure sign-in/session | Not complete | No provider or production auth selected; no bypass allowed. |
| Pilot readiness | Not complete | Browser E2E, deployment, backup/restore and pilot validation remain. |
| Expansion features | Deferred | Start only after MVP is validated. |

## Reporting rules
- A preview is not a functional data-connected feature.
- A PR is complete only after required CI passes and it is merged.
- Never claim local runtime, production authentication, deployment, backup/restore or pilot validation without direct evidence.
- Keep tenant isolation and data integrity safeguards even while simplifying scope.
- Do not invent user validation, metrics, provider choices or infrastructure decisions.
