# OPSFLOW Simple MVP — Scope Reset

**Decision:** Build a small, usable operations tool first. Add advanced capabilities only when real users need them.

## First release: keep it simple

1. **Sign in:** one straightforward, secure sign-in flow. No enterprise identity setup for the first local/demo version.
2. **People and roles:** basic organization members and three practical roles: Admin, Supervisor, Staff.
3. **Dashboard:** a clear list/count of open tasks, pending handovers and unresolved incidents.
4. **Tasks:** create, assign one owner, set a due date, update status and add a short comment.
5. **Handover:** write a shift summary, list pending tasks/incidents, submit it and let the next shift acknowledge it.
6. **Incidents:** record what happened, priority, owner and resolution status.
7. **Notifications:** simple in-app alerts for assignments and handover acknowledgement.
8. **History:** retain who created or changed important records and when.

## Keep from the existing foundation

- Existing Next.js, NestJS, PostgreSQL and Prisma foundation.
- Existing task, handover, incident and notification APIs where they already work.
- Tenant separation and server-side permission checks.
- Basic validation, safe error handling, backups before any real pilot data, and automated tests for critical workflows.

## Defer until later

- WorkOS/Auth0/ZITADEL provider selection and full production OIDC session lifecycle.
- SAML, SCIM, enterprise SSO, advanced identity lifecycle and complex MFA policy management.
- Multi-region deployment, elaborate disaster-recovery targets and paid managed infrastructure.
- Advanced analytics, configurable workflow engines, automation builders and AI features.
- Mobile native apps, offline sync, integrations, asset/inventory/roster modules and partner portals.

## Delivery order

1. Simplify the user experience and navigation.
2. Finish one end-to-end task workflow.
3. Finish create → submit → acknowledge handover.
4. Finish incident create → assign → resolve.
5. Add basic dashboard and in-app notifications.
6. Run automated tests and a small local/staging demonstration.

## Guardrails

- Do not delete existing working APIs, migrations or security controls just to make the code look smaller.
- Do not introduce fake authentication or store access tokens in browser storage.
- Do not use real customer or employer data in demos.
- Keep production use disabled until a real sign-in/session approach, deployment, backups and security review are complete.
- Keep deferred features documented so they can be added later without rebuilding the core.

**Definition of done:** A small team can sign in in the agreed demo environment, create and assign a task, pass a handover, acknowledge it on the next shift, report an incident and see the current status without needing an enterprise setup.
