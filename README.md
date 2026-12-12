# OPSFLOW
### Operations Intelligence & Management Platform
**One Platform. Every Operation. Complete Control.**

OPSFLOW is a configurable, multi-tenant operations platform for coordinating people, tasks, handovers, incidents, corrective actions, inventory, assets and operational intelligence.

**Owner:** Khemraj Bhattarai · **GitHub:** @khemraj73-coder

## Vision
A dependable workspace for aviation catering, logistics, warehousing, manufacturing, hospitality, facilities and other shift-based organizations.

## Core principles
- Solve real operational problems before adding complexity.
- Mobile-friendly frontline workflows and powerful web tools for managers.
- Tenant isolation, least privilege and auditability from day one.
- AI assists people; it never silently makes high-impact decisions.
- Start with a modular monolith; split services only when evidence requires it.

## Delivered foundation
- TypeScript pnpm/Turborepo monorepo with Next.js web and NestJS API.
- PostgreSQL/Prisma tenant data foundation with organizations, users, memberships, roles, permissions, sites, departments and locations.
- Deny-by-default tenant authorization, active membership enforcement and tenant-scoped directory APIs.
- Provider-neutral RS256 access-token verification foundation. This is not a complete production login/session product.
- Tenant-safe task, digital handover, incident, corrective-action, notification and operations dashboard API foundations.
- PostgreSQL-backed HTTP workflow E2E coverage for task assignment, updates, handover submission, acknowledgement, notifications and dashboard counts.
- GitHub Actions CI for database validation/migrations, lint, typecheck, tests, builds and API/Web smoke checks.

## Current delivery status
The engineering, database and tenant-authorization foundations are substantially implemented. The first operations API workflow is in place. The MVP is **not production-ready**: responsive operational screens, handover amendment/reopen/version history, browser-level E2E, complete production authentication, deployment/backup exercises and pilot validation remain.

See [Progress Tracker](docs/PROGRESS_TRACKER.md), [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md), and [Master Execution Prompt](docs/OPSFLOW_MASTER_EXECUTION_PROMPT.md).

## Product scope
MVP: authentication, organization/sites/departments, memberships/roles/permissions, data-backed dashboard, tasks and assignments, digital handover and acknowledgement, incidents, notifications, activity/audit history and responsive web/API.

Later phases: workforce/shift planning, inventory/shortages, checklists/quality, assets/maintenance, reporting, mobile/offline sync, integrations and permission-aware AI.

## Repository guide
- `AGENTS.md` — mandatory coding-agent and contributor instructions
- `PROJECT_MASTER_PLAN.md` — product charter and scope
- `docs/` — architecture, data, security, API, roadmap and progress
- `apps/api/` — NestJS API and Prisma schema/migrations
- `apps/web/` — Next.js web application

## Development
Requirements: Node.js 22+, pnpm 10.12.1, Docker with Compose.

```bash
pnpm install
docker compose up -d
pnpm --filter @opsflow/api exec prisma migrate deploy
pnpm dev
```

Use the documented environment template and [Local Development Guide](docs/LOCAL_DEVELOPMENT.md). Do not add real credentials or customer data. Production authentication remains disabled until the provider and full session lifecycle are implemented and reviewed.

## Contribution rule
Link work to an issue, meet acceptance criteria, test changes, update docs and record actual progress. Never commit secrets or real customer data.

No open-source license has been selected. All rights remain reserved unless a license is added.
