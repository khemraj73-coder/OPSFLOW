# Local Development

## Requirements
- Node.js 22 or newer
- pnpm 10.12.1 (Corepack recommended)
- Docker with Compose plugin

## Setup
1. Clone this repository.
2. Enable pnpm with `corepack enable`.
3. Copy `.env.example` to `.env` and use local-only values.
4. Install dependencies with `pnpm install`.
5. Start PostgreSQL with `docker compose up -d postgres`.
6. Generate the Prisma client: `pnpm --filter @opsflow/api prisma:generate`.
7. Apply database migrations: `pnpm --filter @opsflow/api db:migrate:deploy`.
8. Start the API with `pnpm --filter @opsflow/api dev`.
9. Start the web app with `pnpm --filter @opsflow/web dev`.

Web: http://localhost:3000  
API liveness: http://localhost:4000/api/v1/health  
API readiness: http://localhost:4000/api/v1/health/ready

## Checks
Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`. Integration tests require the local PostgreSQL service and a valid `DATABASE_URL`.

## Current limitations
Production authentication and token verification are not enabled. The repository currently provides a provider-neutral identity adapter contract and an opt-in tenant authorization guard; protected business routes must apply the guard and declare explicit permissions. Operational task, handover and incident modules are not implemented.

Compose credentials are for local development only and must never be reused in shared or production environments.
