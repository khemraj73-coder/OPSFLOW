# OPSFLOW — Initial Operations API Reference

All routes use `/api/v1/organizations/:organizationId`. The organization path value is only a lookup request; the API resolves the caller's active membership and permissions before services access tenant data.

## Organization administration

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/members` | `members:read` | List tenant memberships with minimal user and role summaries |
| GET | `/roles` | `roles:read` | List tenant roles and assigned permission descriptions |
| POST | `/roles` | `roles:manage` | Create a tenant role with a unique name |
| GET | `/permissions` | `roles:read` | Read the application-owned permission catalog |
| POST | `/members/:membershipId/roles/:roleId` | `roles:manage` | Assign an existing same-tenant role to a membership |
| PUT | `/roles/:roleId/permissions` | `roles:manage` | Replace a role's permission composition |
| PATCH | `/members/:membershipId/status` | `members:manage` | Activate, suspend or remove a membership |

Member lists accept `status` (`active`, `suspended`, `removed`), `limit` (1–100; default 50) and `offset` (0–10,000; default 0). Role lists accept `limit` and `offset` with the same bounds. Member results contain membership ID/status/creation time, minimal user ID/email/display name/account status and assigned role names. Role results include permission keys and descriptions. Role creation accepts a trimmed name (1–80 characters) and optional description (maximum 255 characters); duplicate names in the same organization return a conflict. Creation is audited in the same database transaction. Collections are organization-filtered and deterministically ordered. The permission catalog is application-owned; organizations may compose roles from known keys but cannot create new permission capabilities.

Role assignment and permission replacement validate all target records against the active organization. Membership status changes are tenant-scoped. Mutations write audit events transactionally. These routes require the trusted server-side principal and active tenant membership; they do not enable production login by themselves.

## Work items

| Method | Route | Permission | Purpose |
|---|---|---|---|
| POST | `/tasks` | `tasks:manage` | Create a work item |
| GET | `/tasks` | `tasks:read` | List tenant work items |
| GET | `/tasks/:workItemId` | `tasks:read` | Read task, comments and activity |
| POST | `/tasks/:workItemId/assign` | `tasks:manage` | Assign/reassign active tenant member with expected version |
| POST | `/tasks/:workItemId/transitions` | `tasks:manage` | Apply allowlisted status transition |
| POST | `/tasks/:workItemId/comments` | `tasks:manage` | Append a comment |

The task list accepts `q` (case-insensitive match on reference, title or description; maximum 100 characters), `limit` (1–100; default 50) and `offset` (0–10,000; default 0). Results use a stable due-date/creation/ID ordering.

Task states:
- `open → assigned | cancelled`
- `assigned → in_progress | blocked | ready_for_handover | cancelled`
- `in_progress → blocked | ready_for_handover | closed`
- `blocked → in_progress | cancelled`
- `ready_for_handover → in_progress | closed`
- `closed` and `cancelled` are terminal.

Blocking requires a reason. Status and assignment changes use optimistic `version` checks and append activity plus audit records in the same transaction.

## Digital handover

| Method | Route | Permission | Purpose |
|---|---|---|---|
| POST | `/handovers` | `handover:manage` | Create draft with outgoing and incoming members |
| GET | `/handovers` | `handover:read` | List tenant handovers |
| GET | `/handovers/:handoverId` | `handover:read` | Read item snapshots, ordered revisions and parent/successor lineage |
| POST | `/handovers/:handoverId/items` | `handover:manage` | Add a work item snapshot to a draft |
| POST | `/handovers/:handoverId/amendments` | `handover:manage` | Create a reasoned successor version from a submitted/acknowledged handover |
| POST | `/handovers/:handoverId/submit` | `handover:manage` | Submit as the assigned outgoing member |
| POST | `/handovers/:handoverId/acknowledge` | `handover:manage` | Acknowledge every item as the assigned incoming member |

The handover list accepts `status`, `q` (case-insensitive match on reference, title or summary; maximum 100 characters), `limit` (1–100; default 100) and `offset` (0–10,000; default 0), with stable creation-time/ID ordering.

Handover states are `draft → submitted → acknowledged`. Items can only be added to a draft. Submission requires at least one item. Acknowledgement must provide exactly one valid response (`accepted`, `needs_clarification`, `not_accepted`) for every item. Submission and acknowledgement append immutable JSON snapshots to `HandoverRevision`; revision-row updates are rejected by a database trigger.

An outgoing member can amend a submitted or acknowledged handover by posting `{ \"reason\": \"...\" }` to `/handovers/:handoverId/amendments`. The API creates a new draft with `parentHandoverId` and `amendmentReason`, copies the source item snapshots with acknowledgement reset to pending, records an `amendment_created` revision and notifies the incoming member. The successor must be submitted and acknowledged through the normal endpoints. The source handover and its revision snapshots remain unchanged; reopening the same record is intentionally not supported.

## Incidents and corrective actions

| Method | Route | Permission | Purpose |
|---|---|---|---|
| POST | `/incidents` | `incidents:manage` | Report an incident |
| GET | `/incidents` | `incidents:read` | List incidents and corrective actions |
| GET | `/incidents/:incidentId` | `incidents:read` | Read one incident and its ordered corrective actions |
| PATCH | `/incidents/:incidentId/status` | `incidents:manage` | Apply incident status transition |
| POST | `/incidents/:incidentId/corrective-actions` | `incidents:manage` | Assign a corrective action |
| GET | `/corrective-actions/:actionId` | `incidents:read` | Read one corrective action with a narrow incident summary |
| PATCH | `/corrective-actions/:actionId/status` | `incidents:manage` | Update corrective action state |

Incident lists accept `status`, `severity`, `q` (case-insensitive match on reference, title, description or category; maximum 100 characters), `limit` (1–100; default 50) and `offset` (0–10,000; default 0), with stable report-time/ID ordering.

Incident states: `open → investigating | action_required | closed`; `investigating → action_required | resolved | closed`; `action_required → investigating | resolved | closed`; `resolved → investigating | closed`. Closed incidents are terminal in the initial API.

Corrective action states: `open → in_progress | cancelled`; `in_progress → completed | cancelled`. Completed and cancelled are terminal.

## Notifications and dashboard

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/notifications` | `notifications:read` | Read notifications for current membership |
| POST | `/notifications/:notificationId/read` | `notifications:read` | Mark own notification as read |
| GET | `/dashboard/operations` | `dashboard:read` | Read organization-filtered operational counts |

Notification lists accept `unreadOnly`, `q` (case-insensitive match on type, title or body; maximum 100 characters), `limit` (1–100; default 50) and `offset` (0–10,000; default 0), with stable creation-time/ID ordering. Responses remain scoped to the current tenant membership.

In-app notifications are created transactionally for task assignment, handover submission/acknowledgement, handover amendment requests, corrective action assignment and incident status updates. Email, push and scheduled reminders are not implemented.

The dashboard returns current counts for open/overdue work, submitted handovers awaiting acknowledgement, open incidents, overdue corrective actions and unread notifications.

## Security invariants

- Controllers use `TenantAccessGuard` and explicit permission metadata.
- Service methods use server-resolved `TenantContext`; no body-supplied organization ID is trusted.
- Foreign keys bind operational rows and membership references to the same organization.
- Mutations recheck active actor/assignee membership in their transaction.
- Collections and detail reads filter by `organizationId`; notifications additionally filter by `recipientMembershipId`.
- Audit events are written transactionally for business mutations.
- The API does not yet provide a complete login/session product; see `docs/IDENTITY_PROVIDER_SELECTION.md`.


## Audit history

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/audit-events` | `audit:read` | List organization audit events |

The audit history list accepts optional exact `action` and `targetType` filters, `limit` (1–100; default 50) and `offset` (0–10,000; default 0). Results are ordered newest-first with a stable ID tie-breaker. Each response exposes the event ID, actor user ID, action, target type/ID, structured metadata and timestamp. Reads are scoped to the server-resolved organization; audit metadata should not be used as an authorization source.
