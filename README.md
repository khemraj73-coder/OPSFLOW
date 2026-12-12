# OPSFLOW
### Operations Intelligence & Management Platform
**One Platform. Every Operation. Complete Control.**

OPSFLOW is a configurable operations workspace for shift-based teams to manage tasks, handovers and incidents.

**Owner:** Khemraj Bhattarai · **GitHub:** @khemraj73-coder

## Current direction: Simple MVP

We are deliberately keeping the first release small and practical. The first version focuses on:
- Basic sign-in and Admin / Supervisor / Staff roles
- A simple dashboard
- Task creation, assignment and status updates
- Digital handover with next-shift acknowledgement
- Incident reporting and resolution
- Basic in-app notifications and activity history

Advanced enterprise identity, SSO/SCIM, automation, AI, native mobile/offline sync, integrations, inventory, assets and workforce planning are deferred until there is a real need.

See [Simple MVP Scope](docs/SIMPLE_MVP_SCOPE.md) for the current agreed priorities and guardrails.

## Existing engineering foundation

- TypeScript pnpm/Turborepo monorepo with Next.js web and NestJS API.
- PostgreSQL/Prisma data foundation.
- Tenant-scoped authorization and operational APIs for tasks, handovers, incidents, corrective actions, notifications and dashboard data.
- Automated API workflow tests and GitHub Actions CI.

The project is **not production-ready**. The next work is to make the core screens usable and connect them to the existing APIs. Production authentication, deployment, backup/restore and pilot security acceptance must be completed before real operational use.

## Product roadmap

**Now:** simple tasks, handovers, incidents and dashboard.

**Later:** shift rosters, inventory/shortages, checklists, quality workflows, assets/maintenance, reports, mobile/offline support, integrations and permission-aware AI.

## Repository guide

- `AGENTS.md` — contributor instructions
- `PROJECT_MASTER_PLAN.md` — product charter
- `docs/SIMPLE_MVP_SCOPE.md` — current MVP scope
- `docs/` — architecture, API, security, roadmap and progress
- `apps/api/` — NestJS API and Prisma schema/migrations
- `apps/web/` — Next.js web application

## Local development

Requirements: Node.js 22+, pnpm 10.12.1, Docker with Compose.

```bash
pnpm install
docker compose up -d
pnpm --filter @opsflow/api exec prisma migrate deploy
pnpm dev
```

Use the documented environment template and [Local Development Guide](docs/LOCAL_DEVELOPMENT.md). Never commit secrets or real customer data. Do not use demo authentication as production authentication.

## Contribution rule

Keep changes small, link work to an issue, test critical workflows and update the documentation. No open-source license has been selected; all rights remain reserved unless a license is added.
