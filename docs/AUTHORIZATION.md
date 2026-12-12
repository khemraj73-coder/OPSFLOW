# OPSFLOW — API Authorization Contract

## Trusted principal

A verified identity adapter must attach an internal OPSFLOW principal to the request:

- `userId`: internal `users.id`, never a client-supplied value.
- `authSubject`: verified issuer/subject pair from the identity provider.

The adapter must validate token signature, issuer, audience, expiry and nonce before attaching the principal. The repository contains a provider-neutral adapter contract only; no production token verifier or login endpoint is enabled yet.

## Tenant access

Tenant-scoped routes must include an `organizationId` path parameter and apply `TenantAccessGuard`. The guard:

1. Rejects requests without an authenticated principal.
2. Requires an organization path parameter.
3. Resolves an active membership using both organization ID and internal user ID.
4. Loads role permissions for that membership.
5. Requires a non-empty `@RequirePermissions(...)` policy and checks every declared permission.
6. Attaches a `TenantContext` to the request only after authorization succeeds.

Example route usage:

```ts
@UseGuards(TenantAccessGuard)
@RequirePermissions('tasks:read')
@Get('organizations/:organizationId/tasks')
listTasks(@CurrentTenant() tenant: TenantContext) {
  return this.tasksService.listForOrganization(tenant);
}
```

Use `@CurrentPrincipal()` and `@CurrentTenant()` to consume server-resolved context. Never derive tenant access from an arbitrary body, query or header field. Tenant-scoped service methods should accept the complete `TenantContext`, not an untrusted organization ID supplied by the caller.

## Permission catalog and administration

- `PERMISSION_CATALOG` is the application-owned list of permission capabilities. Organizations may compose roles from these keys but cannot create new capabilities.
- `AuthorizationAdminService.seedPermissionCatalog()` idempotently upserts the catalog.
- Role assignment, role-permission replacement and membership-status changes validate target records against the authorized organization.
- These mutations run in database transactions and write an `AuditEvent` in the same transaction. Audit metadata must not contain credentials, tokens or unnecessary personal data.
- The service is an internal application service; a future controller must be guarded with explicit `roles:manage` or `members:manage` permissions.

## Enforcement notes

- The guard is not global. Every tenant-scoped controller must explicitly apply it or use an approved controller-level policy.
- Public health probes are intentionally not tenant-scoped.
- An empty or missing permission policy is denied.
- Database composite foreign keys are defense in depth and do not prevent unscoped reads. Services must filter every tenant-owned query by `tenant.organizationId`.
- Platform-support access must be explicit, narrowly scoped and separately audited; no bypass is implemented.
- Provider selection, token verification, session lifecycle, MFA, CSRF strategy and revocation are not implemented and remain production blockers.
