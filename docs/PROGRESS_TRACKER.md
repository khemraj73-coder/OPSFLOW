# OPSFLOW — Progress Tracker

**Updated:** 2026-12-12  
**Overall:** M1 engineering foundation established (manual local runtime verification remains); M2 database foundation merged; M3 tenant authorization foundations and protected routes are implemented, while production authentication and remaining M3 acceptance work are still open.  
**Current milestone:** M3 — Identity and tenant authorization

## Verified repository work

- [x] Private GitHub repository and project documentation created.
- [x] pnpm workspace, Turborepo foundation, Next.js web shell and NestJS API health endpoints committed.
- [x] GitHub Actions CI provisions PostgreSQL, validates Prisma, migrates database, typechecks, lints, tests, builds and smoke-tests API/Web runtime.
- [x] Prisma tenant foundation: organizations, users, memberships, roles, permissions, sites, departments and locations.
- [x] Composite tenant-safe foreign keys and cross-organization membership-role constraint test.
- [x] Provider-neutral principal contract, tenant context decorators and deny-by-default tenant authorization guard.
- [x] Guard unit tests for missing identity, missing organization, inactive membership, missing policy, missing permission and authorized access.
- [x] TenantAccessGuard requires both active organization membership and an active internal User account (PR #12).
- [x] Authorization administration service and stable permission catalog; tenant-validated role assignment, role-permission replacement and membership status updates write audit events transactionally (PR #6).
- [x] TenantDirectoryService filters site, department and location reads by the server-resolved organization context.
- [x] PostgreSQL integration coverage for cross-tenant directory isolation and cross-tenant authorization administration mutation denial, including no mutation/audit side effects (PR #7).
- [x] Protected tenant directory API routes for sites, departments and locations, each with TenantAccessGuard and an explicit read permission (PR #8).
- [x] HTTP-level authorization tests exercise the real Nest HTTP pipeline for all three directory routes: Sites, Departments and Locations. Tests cover denial when route permissions are missing and authorized tenant-filtered responses; Sites also covers unauthenticated, inactive membership and cross-tenant membership denial (PR #11 and PR #13).
- [x] Identity provider selection and production verification plan documented, including token trust boundary, OIDC transaction checks, session security, key rotation, outage handling and adapter test matrix (PR #9).
- [x] Master execution prompt saved at docs/OPSFLOW_MASTER_EXECUTION_PROMPT.md.
- [x] Interim audit retention/lifecycle decision framework documented in docs/AUDIT_RETENTION_POLICY.md; no retention duration or compliance claim is invented, and the current organization cascade is explicitly flagged for a future lifecycle decision.
- [x] PR #12 requires the internal User account to be active as well as the organization membership; full CI run #49004632361 passed and PR was squash-merged as 9d029b7.

## Outstanding work

- [ ] Select an identity provider only after evaluating deployment, data-residency, privacy, security and cost requirements; record the decision in an ADR.
- [ ] Implement concrete access-token verification with strict algorithm, issuer, audience, time and token-type validation; handle trusted JWKS and key rotation safely.
- [ ] Implement authentication flow and request middleware/guard that attaches an internal principal only after successful verification and internal-user mapping.
- [ ] Define and test session lifecycle, refresh/revocation, logout, MFA, CSRF, recovery, rate limits and provider outage behavior before production login.
- [ ] Add database-backed suspended-user coverage where practical; current unit and HTTP predicate assertions verify the guard's active-user condition.
- [ ] Review tenant-scoped write service coverage, administrative controller permission enforcement, audit schema/indexes and retention.
- [ ] Re-check every M3 Issue #4 acceptance criterion; close only when all in-scope work is implemented and verified.
- [ ] Manually verify local developer runtime (M1 follow-up); CI smoke tests do not replace local setup verification.
- [ ] Build digital handover, task/workflow and incident modules (M4+).
- [ ] Mobile and desktop clients; production deployment.

## Next actions

1. Review audit event schema, indexes, lifecycle and retention requirements; do not invent a legal retention duration.
2. Ensure every administrative mutation is reachable only through an explicitly permission-guarded controller; keep the current service internal until such routes are designed and tested.
3. Compare viable identity providers against docs/IDENTITY_PROVIDER_SELECTION.md and actual customer deployment constraints; record the decision in an ADR before implementing a vendor adapter.
4. Implement verified principal attachment and its negative/positive tests; keep production login disabled until the complete trust boundary and session policy are verified.
5. Add database-backed suspended-user coverage where practical, then reassess Issue #4 and M1 local runtime verification independently.

## Reporting rule

Only mark a check complete after its command or workflow has actually passed. Record run links, failures and limitations. Local developer runtime has not been manually verified. Protected tenant routes exist, but they are not production-login-ready because no concrete verifier or request principal attachment exists.
