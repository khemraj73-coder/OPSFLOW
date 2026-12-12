# OPSFLOW — API Authorization Contract

## Trusted principal

A verified identity adapter must attach an internal OPSFLOW principal to the request:

- `userId`: internal `users.id`, never a client-supplied value.
- `authSubject`: verified issuer/subject pair from the identity provider.

The adapter must validate token signature, issuer, audience, expiry and nonce before attaching the principal. The current repository contains the adapter interface only; no production token verifier or login endpoint is enabled yet.

## Tenant access

Tenant-scoped routes must include an `organizationId` path parameter and apply `TenantAccessGuard`. The guard:
1. Rejects requests without an authenticated principal.
2. Requires an organization path parameter.
3. Resolves an active membership using both organization ID and internal user ID.
4. Loads role permissions for that membership.
5. Checks all permissions declared with `@RequirePermissions(...)`.
6. Attaches a `TenantContext` to the request only after authorization succeeds.

Example route usage:

```ts
@UseGuards(TenantAccessGuard)
@RequirePermissions('tasks:read')
@Get('organizations/:organizationId/tasks')
listTasks(@CurrentTenant() tenant: TenantContext) {
  return this.tasksService.listForOrganization(tenant.organizationId);
}
```

Use `@CurrentPrincipal()` and `@CurrentTenant()` to consume server-resolved context. Never derive tenant access from an arbitrary body, query or header field.

## Enforcement notes

- The guard is not global. Every tenant-scoped controller must explicitly apply it or use an approved controller-level policy.
- Public health probes are intentionally not tenant-scoped.
- A missing permission list means active membership is required but no additional permission is checked. Protected business routes should always declare at least one permission.
- Database composite foreign keys are defense in depth and do not prevent unscoped reads. Services must filter every tenant-owned query by the authorized organization ID.
- Provider selection, token verification, session lifecycle, MFA, CSRF strategy and revocation are not implemented and remain production blockers.
