# Tenant-scoped service contract

Tenant-owned application services must receive the server-resolved `TenantContext` created by `TenantAccessGuard`. They must not accept an organization ID from a request body, query parameter or arbitrary header as proof of authorization.

## Required pattern

- Controller applies `TenantAccessGuard` and an explicit `@RequirePermissions(...)` policy.
- Controller obtains context through `@CurrentTenant()`.
- Service method requires `TenantContext`.
- Every Prisma query against tenant-owned data includes `organizationId: tenant.organizationId`.
- Related records are looked up with both the resource ID and organization ID.
- Mutations and their audit events execute in one transaction.

`TenantDirectoryService` is the reference implementation for organization-scoped site, department and location reads. Its methods accept no caller-supplied tenant identifier and every query includes the organization filter.

## Tests

- Unit tests verify all directory reads include the tenant filter.
- PostgreSQL integration tests verify an authorized tenant sees only its own directory records and cannot use authorization administration services to mutate another tenant's membership or role.
- Database composite foreign keys remain defense in depth; they do not replace explicit filters on reads.

## Prohibited patterns

- `findUnique({ where: { id } })` for a tenant-owned record unless the query is additionally constrained through a tenant-safe composite key.
- Trusting an organization ID from the request body/query/header.
- Returning unrestricted Prisma models where they may expose internal or cross-tenant data.
- Catching and suppressing authorization or tenant-isolation failures.
