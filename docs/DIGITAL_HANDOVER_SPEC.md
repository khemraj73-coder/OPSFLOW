# OPSFLOW — Digital Handover and Core Workflow Specification

**Status:** Approved implementation target for M4 issue #18  
**Product principle:** Configure each organization's operational vocabulary and workflow; never encode one customer's operating model as global application logic.

## 1. Outcome

A team can take an operational issue from creation through ownership, work updates, shift handover, incoming acknowledgement and closure. Every meaningful transition is tenant-scoped, permission-checked, time-stamped and auditable.

The first vertical slice is intentionally narrow. Inventory, shift scheduling, mobile offline sync, AI actions and billing are not prerequisites.

## 2. Core concepts

### Work item
A work item represents an operational task, exception, follow-up or unresolved issue.

Required attributes:
- Organization and optional site, department and location.
- Human-readable reference unique within the organization.
- Title, description, category and priority.
- Status: `open`, `assigned`, `in_progress`, `blocked`, `ready_for_handover`, `closed`, `cancelled`.
- Creator membership and optional assignee membership.
- Optional due time, start time and completion time.
- Created/updated timestamps and optimistic concurrency version.

Status transitions must be explicit and validated on the server. A client cannot set arbitrary status or creator IDs.

### Activity and comments
- Comments are append-only user contributions; edits/deletes, if later allowed, must preserve an audit trail.
- Activity entries are append-only and record actor membership, action key, target, timestamp and minimal structured metadata.
- Avoid storing credentials, tokens, sensitive personal data or unnecessary free-text copies in metadata.
- Status and assignment changes create activity entries in the same database transaction as the mutation.

### Digital handover
A handover is a responsibility-transfer record for a configurable team, site, department, shift or handover window.

Required attributes:
- Organization and optional site/department/location/team references.
- Handover reference, title/summary, shift/window label and configured start/end times.
- Outgoing owner membership; incoming owner membership may be assigned before submission or selected by policy.
- Status: `draft`, `submitted`, `acknowledged`. Amendments are separate successor handover records linked to their source; the source record is not reopened or overwritten.
- Submitted and acknowledged timestamps plus actor membership references.
- Version number and links to prior versions/amendments.

Each handover item captures:
- Work item reference where applicable, plus a title/description snapshot for context.
- State at handover, priority, current owner and due time.
- Outstanding action, exception/blocker and supporting evidence references.
- Incoming acknowledgement per item: `accepted`, `needs_clarification`, `not_accepted`.
- Resolution note and acknowledgement timestamp.

An acknowledged or submitted handover is retained as an immutable historical record. The API appends tenant-scoped JSONB revision snapshots at submission and acknowledgement, including item state and acknowledgement notes. Revision records carry a monotonically increasing number, event type, actor membership and timestamp, and are exposed on the detail read. A database trigger rejects updates to revision rows. An amendment creates a new successor handover linked to the original by `parentHandoverId`, with a required reason and copied item snapshots reset to pending acknowledgement. The incoming owner is notified; the successor then follows the normal submit/acknowledge lifecycle. The original status and snapshots are not changed. Reopening the same record is intentionally not supported; corrections always create a new version.

### Incident
An incident is a structured record for an event requiring investigation or corrective action. It may create or link to one or more work items. Severity, category, location, occurrence time, reported time, reporter, status, investigation and corrective actions must be configurable where appropriate.

M4 may deliver a minimal incident intake and follow-up only if it does not delay the core handover vertical slice; full quality/compliance workflows remain later scope.

### Notification
Notifications are tenant-scoped and recipient-specific. Initial events:
- Work item assigned/reassigned.
- Due date approaching or overdue (scheduled delivery is later).
- Work item blocked or ready for handover.
- Handover submitted, acknowledgement requested, clarification requested or acknowledged.
- Incident assigned or corrective action due.

Notifications are delivery hints, not the source of truth. The underlying work item/handover state remains authoritative.

## 3. Tenant and authorization model

- Every operational row includes `organizationId`.
- Relationships to organization-owned entities use composite foreign keys such as `[entityId, organizationId]`.
- Actor/assignee references use membership IDs, not unverified user IDs; validate active membership and any site/team scope.
- All service methods accept server-resolved `TenantContext`; never accept a client-supplied organization ID as proof of access.
- Every controller applies `TenantAccessGuard` and explicit permission metadata.
- Reads use explicit organization filters and narrow projections.
- Writes validate both tenant ownership and allowed state transitions inside a transaction.
- Audit events are written transactionally for ownership, status, submission, acknowledgement, amendment and closure actions.

Initial permission keys (stable application-owned catalog):
- `tasks:read`, `tasks:create`, `tasks:update`, `tasks:assign`, `tasks:close`
- `handovers:read`, `handovers:create`, `handovers:submit`, `handovers:acknowledge`, `handovers:amend`, `handovers:close`
- `incidents:read`, `incidents:create`, `incidents:update`, `incidents:manage`
- `notifications:read`

Permission naming must be added to the canonical catalog and seeded idempotently before exposing routes.

## 4. Suggested API surface

All routes are organization-scoped and versioned under `/api/v1`.

- `POST /organizations/:organizationId/tasks`
- `GET /organizations/:organizationId/tasks`
- `GET /organizations/:organizationId/tasks/:taskId`
- `PATCH /organizations/:organizationId/tasks/:taskId`
- `POST /organizations/:organizationId/tasks/:taskId/comments`
- `POST /organizations/:organizationId/tasks/:taskId/transitions`
- `POST /organizations/:organizationId/handovers`
- `GET /organizations/:organizationId/handovers`
- `GET /organizations/:organizationId/handovers/:handoverId`
- `POST /organizations/:organizationId/handovers/:handoverId/items`
- `POST /organizations/:organizationId/handovers/:handoverId/submit`
- `POST /organizations/:organizationId/handovers/:handoverId/acknowledge`
- `POST /organizations/:organizationId/handovers/:handoverId/amendments`
- `GET /organizations/:organizationId/dashboard/operations`
- `GET /organizations/:organizationId/notifications`
- `POST /organizations/:organizationId/notifications/:notificationId/read`

Use pagination, validated filters and deterministic ordering for collections. Use idempotency keys for retry-sensitive submit/acknowledge commands. Return stable error codes for invalid state transitions and stale versions.

## 5. Workflow state rules

1. Draft work item can be assigned; assignment must target an active membership in the same organization.
2. Work begins through an explicit transition; status cannot jump arbitrarily.
3. A blocked item must include a reason; a ready-for-handover item must have an owner and sufficient summary.
4. A handover can be submitted only by an authorized outgoing member and only when it has at least one item or a documented no-items declaration.
5. Submission snapshots item state and records the submitting actor/time; the snapshot is persisted as revision 1 (or the next revision) in the same transaction.
6. Only an authorized incoming member can acknowledge; each item must be accepted, clarified or explicitly not accepted. A second immutable revision captures the acknowledged item-level result.
7. Acknowledgement does not automatically close unresolved work items. Ownership transfer and work-item closure are separate, explicit actions.
8. Amendments after submission or acknowledgement create a new successor handover with a mandatory reason, parent link and copied item snapshots. The incoming owner is notified and must acknowledge the successor. The source handover remains unchanged. Revision-row updates are rejected by a database trigger; retention-driven cascade deletion remains governed by organization data-retention policy.
9. Closure requires all handover items to be resolved, transferred to an explicit owner, or explicitly waived with reason and permission.
10. Cancel/reopen operations are explicit and audited.

## 6. Initial UI requirements

- Operations overview: current, upcoming and overdue work; filters by site, department, location, team, status and priority.
- Work item list and detail: owner, due time, activity, comments, next allowed actions.
- Handover workspace: outgoing items, exceptions, submission review, incoming acknowledgement and per-item notes.
- Clear status labels and timestamps; avoid using color as the only status indicator.
- Responsive web first, optimized for desktop control-room use and mobile acknowledgement.
- No hard-coded customer department lists or shift times; configuration will be a later admin capability.

## 7. QACC/OCC as a validation example, not a hard-coded model

QACC/OCC can validate real-world handover requirements such as shift-to-shift responsibility transfer, current/upcoming work, committed ready times, shortages/exceptions, department ownership and acknowledgement. The software must represent these through configurable sites, departments, teams, locations, categories, priorities, custom fields and handover windows.

Do not hard-code QACC-specific meal batch codes, SPML codes, lounge names, internal abbreviations, department lists or shift times into shared business logic. A future QACC demo tenant may load these as tenant configuration and sample data only. Do not include confidential operational data in public fixtures.

## 8. Verification and acceptance

- Unit tests for transition rules, ownership checks, validation and amendment behavior.
- PostgreSQL integration tests for tenant-scoped relations, membership assignment, transaction rollback and audit side effects.
- HTTP tests proving unauthenticated, missing-permission, inactive-member and cross-tenant requests are denied before mutation.
- HTTP success tests for create → assign → update → submit handover → acknowledge → close.
- Tests for duplicate/idempotent submit and acknowledgement, stale versions and concurrent updates.
- No test relies only on mocked service calls for the critical authorization and tenant-isolation claims.
- CI must validate schema, generate Prisma, apply migrations, typecheck, lint, run tests, build and smoke-test API/Web.

## 9. Delivery sequence

1. Add tenant-safe Prisma models and migration for work items, activity/comments and handover records/items.
2. Add stable permissions and transactional services.
3. Add permission-guarded HTTP controllers and request validation.
4. Add PostgreSQL and HTTP authorization/integration coverage.
5. Add responsive web pages for task list/detail and handover submit/acknowledgement.
6. Add dashboard read model and notification records.
7. Run the full vertical-slice acceptance journey and update the progress tracker with evidence.


## 10. Incident, corrective action and dashboard API extension

The M4 API extension adds tenant-scoped incident intake, allowlisted incident status transitions, corrective action assignment/status, recipient-specific in-app notifications and an operations dashboard summary.

- Incident creation requires category, title and severity; optional site and department references are validated against the active organization.
- Corrective actions must belong to an incident in the same organization and be assigned to an active organization membership.
- Corrective action assignment creates a notification in the same transaction.
- Task assignment, handover submission and handover acknowledgement emit in-app notifications transactionally.
- Notification reads and read-state updates are scoped to the authenticated membership; clients cannot mark another member's notification as read.
- Dashboard summary counts are derived from organization-filtered work items, handovers, incidents, corrective actions and notifications.
- Status transitions use optimistic version checks and audit events.
- Notification delivery is in-app only; email, push, scheduled reminders and real-time delivery are later integrations.
