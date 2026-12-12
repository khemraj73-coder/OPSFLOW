# OPSFLOW — Simple MVP Roadmap

The first release is intentionally small. Complete one usable workflow at a time; do not build the future phases before the core product works.

## MVP — first usable release

### 1. Foundation
- [x] TypeScript monorepo, Next.js web and NestJS API
- [x] PostgreSQL/Prisma data foundation and tenant-scoped authorization
- [x] Core APIs for tasks, handovers, incidents, notifications and dashboard counts
- [x] CI for schema, migrations, lint, typecheck, tests, build and smoke checks
- [ ] Verify a clean local setup from the documented instructions
- [ ] Agree a simple secure sign-in/session approach; do not fake authentication

### 2. Tasks
- [ ] Task list with search and basic status filters
- [ ] Create task with title, description, priority, due date and owner
- [ ] Task detail with comments and activity history
- [ ] Update status and reassign with server-side permission checks
- [ ] Small-screen layout and clear empty/loading/error states

### 3. Digital handover
- [ ] Create a shift handover with a short summary
- [ ] Add pending tasks and incidents
- [ ] Submit the handover to the next shift
- [ ] Incoming shift acknowledges receipt
- [ ] View prior handovers and amendments without rewriting history

### 4. Incidents
- [ ] Report an incident with category, description and priority
- [ ] Assign an owner and due date
- [ ] Update progress and record resolution
- [ ] Show open and resolved incidents in a simple list

### 5. Overview and notifications
- [ ] Connect dashboard cards to real persisted data
- [ ] Show recent task, handover and incident activity
- [ ] Show in-app notifications and allow marking them read

### MVP acceptance
A small team in a safe demo/staging environment can complete this sequence using persisted records: create a task → assign it → update it → include it in a handover → next shift acknowledges → report and resolve an incident. Critical tests pass and the UI works on phone and desktop.

## Deferred — add only after MVP feedback

- Enterprise SSO, SAML, SCIM and advanced identity lifecycle
- Complex workflow builder, approvals and automation
- Advanced analytics and configurable reports
- AI search, summaries and assisted actions
- Native iOS/Android applications and offline synchronization
- Inventory, shortage/stock movement, assets, maintenance and workforce rosters
- Partner portals and broad third-party integrations
- Multi-region infrastructure and complex disaster-recovery automation

## Non-negotiable safeguards

Keep tenant isolation, server-side authorization, input validation, auditability for consequential changes, secure sessions, safe error handling and tests. Never use fake authentication, browser-stored access tokens, real employer/customer data in demos, or production infrastructure without explicit approval.

## Delivery discipline

Work on one small issue per branch. Reuse the existing API and database foundations. Run relevant tests and CI. Do not mark a feature complete until it is implemented and verified. Keep production disabled until sign-in, deployment, backup/restore and security acceptance are complete.
