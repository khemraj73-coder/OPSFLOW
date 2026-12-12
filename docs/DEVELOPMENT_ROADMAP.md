# OPSFLOW — Development Roadmap

Estimates are planning ranges, not promises. Re-estimate after discovery.

## M0 — Product and repository foundation
- [x] Private repository created
- [x] Product charter and agent rules
- [x] Architecture, data, feature, security and AI planning docs
- [ ] Validate first-vertical workflows with users
- [ ] Record initial architecture decisions
Exit: first end-to-end workflow and MVP scope approved.

## M1 — Engineering foundation
- [ ] Scaffold pnpm/Turborepo TypeScript monorepo
- [ ] Formatting, lint, strict type-check
- [ ] NestJS API and Next.js web shell
- [ ] PostgreSQL and migration workflow
- [ ] Docker local development
- [ ] CI for lint, type-check and tests
- [ ] Environment template and secret handling
Exit: clean clone installs, runs, migrates and passes CI.

## M2 — Identity and organization
- [ ] Authentication and session lifecycle
- [ ] Organizations, sites, departments
- [ ] Memberships, roles and permission checks
- [ ] Tenant isolation tests
- [ ] Audit foundation
Exit: two tenants use the system without data leakage.

## M3 — Core operational workflow
- [ ] Task CRUD, assignment and transitions
- [ ] Comments and activity history
- [ ] Digital handover and acknowledgement
- [ ] Incident reporting and corrective actions
- [ ] In-app notifications
- [ ] Data-backed operations dashboard
Exit: demonstrate issue → owner → work → handover → acknowledgement → closure.

## M4 — Pilot readiness
- [ ] Responsive UI, search, filters and pagination
- [ ] Accessibility and usability review
- [ ] E2E critical journey tests
- [ ] Backup/restore and deployment runbook
- [ ] Pilot feedback and bug triage
Exit: limited pilot with support and rollback plan.

## M5 — Operational depth
- [ ] Workforce and shift planning
- [ ] Inventory and shortage workflows
- [ ] Asset register and maintenance
- [ ] Checklists and quality actions
- [ ] Metric definitions and reporting

## M6 — Mobile and integrations
- [ ] Confirm offline use cases and sync requirements
- [ ] Build Expo mobile app
- [ ] Define conflict resolution and retry behavior
- [ ] Add selected integrations and automation
- [ ] Desktop only if validated need exists

## M7 — Intelligence and scale
- [ ] Permission-aware AI search/summaries
- [ ] AI evaluation and action approval
- [ ] Performance/capacity tests
- [ ] Security and privacy review
- [ ] Commercial packaging and onboarding

Priorities: P0 security, tenant isolation and data integrity; P1 MVP and pilot blockers; P2 usability/reporting; P3 expansion. Do not advance with critical security blockers open.
