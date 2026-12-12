# OPSFLOW — API Authorization Contract

## Trusted principal

A verified identity adapter must attach an internal OPSFLOW principal to the request:

- `userId`: internal `users.id`, never a client-supplied value.
- `authSubject`: verified external issuer/subject identity, mapped to the internal user.

The repository contains a provider-neutral RS256 access-token verifier and principal middleware. Production login, OIDC callback/session lifecycle and a configured provider are not enabled; see issue #24.

A concrete access-token verifier must validate signature using a strict algorithm allowlist and trusted issuer JWKS, exact issuer, intended API audience, expiry, not-before and the configured access-token type/profile. OIDC ID-token nonce, state and PKCE checks belong to the authentication transaction; do not assume nonce is a generic access-token claim. Never trust decoded-but-unverified token payloads.

## Tenant access

Tenant-scoped routes must include an `organizationId` path parameter and apply `TenantAccessGuard`. The guard:

1. Rejects requests without an authenticated principal.
2. Requires an organization path parameter.
3. Resolves a membership using both organization ID and internal user ID, requiring membership status `active` and related internal User status `active`.
4. Loads role permissions for that membership.
5. Requires an explicit non-empty `@RequirePermissions(...)` policy and checks the declared permission(s).
6. Attaches a `TenantContext` to the request only after authorization succeeds.

A suspended or otherwise non-active internal User cannot gain access merely because an organization membership remains active.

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

## Implemented protected directory routes

The API exposes the following tenant-scoped read endpoints:

- `GET /api/v1/organizations/:organizationId/sites` — requires `sites:read`.
- `GET /api/v1/organizations/:organizationId/departments` — requires `departments:read`.
- `GET /api/v1/organizations/:organizationId/locations` — requires `locations:read`.

The controller applies `TenantAccessGuard` at controller level. Each handler declares its own permission policy and passes only the guard-created `TenantContext` to `TenantDirectoryService`. Controller tests assert guard metadata, each permission policy and tenant-context propagation.

HTTP-level tests exercise the real NestJS request pipeline for all three routes. Sites covers no principal (401), no active membership (403), missing permission (403), membership absent from the requested organization (403), and authorized access (200) with organization-filtered data. Departments and Locations each cover missing-permission denial (403) without a data query and authorized tenant-filtered success (200). Guard unit tests also verify denial when the internal User account is suspended while membership is otherwise active. Database-backed suspended-user coverage remains follow-up work.

These routes are protected but are not yet usable with a real login: a verified identity-provider adapter and request principal attachment are still production blockers. Do not add a runtime test or development authentication bypass to make them appear available.

## Tenant member and role directory

The API exposes the following organization-scoped read endpoints:

- `GET /api/v1/organizations/:organizationId/members` — requires `members:read`; supports `status` (`active`, `suspended`, `removed`), `limit` (1–100; default 50) and `offset` (0–10,000; default 0). Results include membership ID/status/creation time, minimal user identity (ID, email, display name and account status) and assigned role names.
- `GET /api/v1/organizations/:organizationId/roles` — requires `roles:read`; supports `limit` and `offset` with the same bounds; returns tenant roles and assigned permission keys/descriptions.
- `GET /api/v1/organizations/:organizationId/permissions` — requires `roles:read`; returns the read-only application permission catalog.

Member and role collection queries are filtered by the guard-created `TenantContext.organizationId` and use deterministic ordering. The controller rejects unknown member status filters and invalid pagination before calling the service. HTTP tests cover missing read permissions, authorized access, query validation and trusted tenant-context propagation.

## Permission catalog and administration

- `PERMISSION_CATALOG` is the application-owned list of permission capabilities. Organizations may compose roles from these keys but cannot create new capabilities.
- `AuthorizationAdminService.seedPermissionCatalog()` idempotently upserts the catalog.
- Role assignment, role-permission replacement and membership-status changes validate target records against the authorized organization.
- These mutations run in database transactions and write an `AuditEvent` in the same transaction. Audit metadata must not contain credentials, tokens or unnecessary personal data.
- The controller applies `TenantAccessGuard` at controller level. Role assignment requires `roles:manage`, role-permission replacement requires `roles:manage`, and membership status changes require `members:manage`. Read endpoints use `members:read` or `roles:read`. The service itself does not replace route-level authorization.

## Enforcement notes

- The guard is not global. Every tenant-scoped controller must explicitly apply it or use an approved controller-level policy.
- Public health probes are intentionally not tenant-scoped.
- An empty or missing permission policy is denied.
- Database composite foreign keys are defense in depth and do not prevent unscoped reads. Services must filter every tenant-owned query by `tenant.organizationId`.
- Platform-support access must be explicit, narrowly scoped and separately audited; no bypass is implemented.
- Provider selection, token verification, request principal attachment, session lifecycle, MFA, CSRF strategy and revocation are not implemented and remain production blockers.
