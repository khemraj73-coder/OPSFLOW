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
6. Start the API with `pnpm --filter @opsflow/api dev`.
7. Start the web app with `pnpm --filter @opsflow/web dev`.

Web: http://localhost:3000  
API health: http://localhost:4000/api/v1/health

## Checks
Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`.

## Current limitations
The health endpoint does not connect to PostgreSQL. Database schema, migrations, authentication and operational business modules are not implemented. Compose credentials are for local development only and must never be reused in shared or production environments.
