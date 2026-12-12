# Changelog

Notable project changes are recorded here. This is an engineering changelog, not a complete commit history.

## Unreleased

### Added
- Protected tenant directory endpoints for sites, departments and locations.
- Controller-level tenant authorization guard and explicit permission policy on each directory route.
- Controller tests covering guard metadata, route permission policies and server-resolved tenant context propagation.
- Authorization documentation for the protected directory endpoints and their current authentication limitation.

### Security
- Tenant directory reads require a server-resolved TenantContext and remain organization-scoped in the service layer.
- No development authentication bypass or shared credential was introduced.
- Real identity-provider verification and request-principal attachment remain unimplemented production blockers.

## Previously delivered
- TypeScript monorepo, Next.js web shell, NestJS API and GitHub Actions CI.
- PostgreSQL/Prisma tenant foundation with organizations, users, memberships, roles, permissions, sites, departments and locations.
- Provider-neutral principal contract, tenant context decorators and deny-by-default tenant authorization guard.
- Permission catalog, transactional role/membership administration and audit events.
- Tenant-scoped directory read service and PostgreSQL cross-tenant isolation integration tests.
- Master execution prompt: `docs/OPSFLOW_MASTER_EXECUTION_PROMPT.md`.
