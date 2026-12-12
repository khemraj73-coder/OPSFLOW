# Changelog

Notable project changes are recorded here. This is an engineering changelog, not a complete commit history.

## Unreleased

### Documentation
- Reconciled the README and development roadmap with the merged tenant authorization and operations API work.
- Clarified that M4 backend APIs are delivered while responsive UI, handover revisions, browser E2E and pilot validation remain open.
- Clarified that the RS256 access-token verifier is an authentication foundation, not a complete production login/session lifecycle.

### Delivered foundation
- Tenant-safe task/work-item APIs with assignment, controlled status transitions, comments and activity history.
- Digital handover APIs with draft creation, item snapshots, submission and per-item acknowledgement.
- Incident and corrective-action APIs with controlled status transitions.
- Tenant-scoped in-app notifications and notification read state.
- Data-backed operations dashboard counts.
- PostgreSQL-backed HTTP E2E workflow covering task ownership and updates through handover acknowledgement and dashboard/notification verification.

### Security
- No development authentication bypass or shared credential was introduced.
- Production login remains disabled until identity-provider selection and the complete OIDC/session lifecycle in issue #24 are implemented and reviewed.
- No production deployment, compliance certification or pilot validation is claimed.

## Previously delivered
- TypeScript monorepo, Next.js web shell, NestJS API and GitHub Actions CI.
- PostgreSQL/Prisma tenant foundation with organizations, users, memberships, roles, permissions, sites, departments and locations.
- Provider-neutral principal contract, tenant context decorators and deny-by-default tenant authorization guard.
- Permission catalog, transactional role/membership administration and audit events.
- Tenant-scoped directory read service and PostgreSQL cross-tenant isolation integration tests.
- Master execution prompt: `docs/OPSFLOW_MASTER_EXECUTION_PROMPT.md`.
