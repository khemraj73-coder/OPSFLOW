# OPSFLOW — Progress Tracker

**Updated:** 2026-12-12  
**Overall:** M1 engineering foundation established (local developer runtime still needs manual verification); M2 database foundation merged; M3 identity and tenant authorization foundation substantially implemented and under final acceptance review.  
**Current milestone:** M3 — Identity and tenant authorization

## Verified repository work

- [x] Private GitHub repository and project documentation created.
- [x] pnpm workspace and Turborepo foundation committed.
- [x] Next.js web shell and NestJS API health endpoints committed.
- [x] GitHub Actions CI with PostgreSQL migration, build and API/Web runtime smoke checks.
- [x] Prisma tenant foundation: organizations, users, memberships, roles, permissions, sites, departments and locations.
- [x] Composite tenant-safe foreign keys and cross-organization membership-role constraint test.
- [x] Provider-neutral principal contract, tenant context decorators and deny-by-default tenant authorization guard.
- [x] Guard unit tests for unauthenticated requests, missing organization, inactive membership, absent policy, missing permission and success.
- [x] M3 PR #5 merged after complete CI success: https://github.com/khemraj73-coder/OPSFLOW/pull/5
- [x] Authorization administration service, permission catalog, membership role assignment, role permission updates and membership status changes with transactional audit events (PR #6): https://github.com/khemraj73-coder/OPSFLOW/pull/6
- [x] TenantDirectoryService with explicit organizationId filters for site, department and location reads.
- [x] PostgreSQL integration coverage for cross-tenant directory read isolation and cross-tenant authorization administration mutation denial; verifies no mutation or audit side effects.
- [x] PR #7 merged after all CI checks passed: https://github.com/khemraj73-coder/OPSFLOW/pull/7
- [x] PR #7 CI run #49000769304 passed Prisma validation, migration, typecheck, lint, tests, build and API/Web smoke tests.
- [x] Master execution prompt saved at docs/OPSFLOW_MASTER_EXECUTION_PROMPT.md.

## Outstanding work

- [ ] Add a protected tenant API controller/route example that demonstrably wires TenantAccessGuard and explicit @RequirePermissions policies; test route-level authorization.
- [ ] Review and complete M3 acceptance for tenant-scoped write services, audit coverage/indexes and administrative permission enforcement.
- [ ] Complete identity-provider adapter selection criteria and production token-verification plan; do not enable a login bypass.
- [ ] Review Issue #4 acceptance criteria and close only when every in-scope item is verified.
- [ ] Manually verify local developer runtime (M1 follow-up); CI smoke tests do not replace local setup verification.
- [ ] Operational task, digital handover and incident modules (M4+).
- [ ] Mobile and desktop clients.
- [ ] Production deployment.

## Next actions

1. Inspect Issue #4 and current API module structure; add a minimal protected tenant route/controller with explicit permission policy and tests.
2. Verify tenant authorization occurs before every administrative service call; document the contract and add route-level tests.
3. Review audit event schema/indexes and the OIDC-compatible identity adapter contract; document the production verification requirements.
4. Run full CI and review M3 acceptance criteria before closing Issue #4.
5. Keep local runtime verification as a separate M1 follow-up.

## Reporting rule

Only mark a check complete after its command or workflow has actually passed. Record run links, failures and limitations. Local developer runtime has not been manually verified.
