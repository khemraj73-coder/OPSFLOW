# OPSFLOW — Simple MVP Execution Brief

## Product
OPSFLOW is a practical operations workspace for shift-based teams. Its first release should make daily work easier, not attempt to become a large enterprise platform immediately.

**Owner:** Khemraj Bhattarai (@khemraj73-coder)  
**Repository:** https://github.com/khemraj73-coder/OPSFLOW  
**Slogan:** One Platform. Every Operation. Complete Control.

## Current product decision
Keep the first release simple. Deliver these features first:
1. Basic secure sign-in and three roles: Admin, Supervisor and Staff.
2. A small dashboard showing open tasks, pending handovers and open incidents.
3. Tasks: create, assign, set due date, comment and update status.
4. Digital handover: write summary, include pending work, submit and acknowledge.
5. Incidents: report, assign, update and resolve.
6. Basic in-app notifications and activity history.

Do not start enterprise or expansion features until this workflow is useful and validated.

## Deferred features
Do not prioritize enterprise SSO/SAML/SCIM, complex identity lifecycle, workflow builders, advanced analytics, AI, native mobile/offline sync, integrations, inventory, assets, workforce rosters, partner portals or multi-region infrastructure. Keep existing foundations intact where practical; deferring a feature does not mean deleting safe, working code.

## Existing technical foundation
Use the current pnpm/Turborepo TypeScript monorepo, Next.js web app, NestJS API, PostgreSQL and Prisma. Reuse existing tenant-safe APIs and schema. Do not replace dependencies or architecture without a concrete need.

## Security requirements that remain mandatory
- Tenant isolation and server-side permission checks on every protected read/write.
- No trust in client-supplied organization, membership or role identifiers.
- No fake authentication, development auth bypass or access tokens in localStorage/sessionStorage.
- Secure server-side sessions and password/token handling.
- Validate all inputs and use database transactions/constraints for integrity.
- Use synthetic demo data only.
- Keep production disabled until authentication, deployment, backup/restore and security review are complete.

## Work method
1. Check current GitHub main, issues, PRs and latest CI before starting.
2. Read AGENTS.md and relevant code/docs.
3. Choose one small unfinished acceptance criterion.
4. Create a feature branch; do not commit feature work directly to main.
5. Reuse existing services, components and API contracts.
6. Add/update focused tests; run lint, typecheck, tests and build as applicable.
7. Inspect the diff for regressions, accessibility and tenant/security boundaries.
8. Update documentation and progress only to reflect verified work.
9. Open a PR with exact test evidence. Merge only when required checks pass.

## First delivery order
1. Establish a simple, secure demo/staging sign-in approach without an enterprise provider dependency.
2. Complete the live task list/create/detail/update workflow.
3. Complete create → submit → acknowledge handover.
4. Complete incident report → assign → resolve.
5. Connect the dashboard and simple notifications to persisted records.
6. Verify phone/desktop usability and critical browser journeys.

If a secure sign-in choice or environment setup is a blocker, keep the UI/API work moving where possible but do not bypass authentication.

## Definition of done
A feature is done only when acceptance criteria are implemented, tests pass, tenant isolation is verified, docs are accurate and the PR reports limitations honestly. A preview screen is not a live feature. CI passing is not proof of production readiness.

## Reporting
At each work session report changed files, branch/PR/commit, exact checks and outcomes, remaining blockers and the single next task. Never claim deployment, production readiness or ongoing background work without evidence.
