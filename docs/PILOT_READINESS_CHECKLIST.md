# OPSFLOW — Pilot Readiness Checklist

**Status:** Not pilot-ready. This checklist is an evidence gate, not a declaration of completion.  
**Owner:** Product/service owner to be assigned.  
**Rule:** A checkbox may be marked complete only when the linked evidence exists and the responsible reviewer accepts it.

## Gate 0 — Product and pilot scope

- [ ] Name the pilot organization, sponsor, operational owner and day-to-day users.
- [ ] Validate one real workflow with users (work item → assignment → update → handover → item acknowledgement → closure).
- [ ] Agree the pilot sites, departments, teams, shift windows and terminology; configure these rather than hard-coding customer vocabulary.
- [ ] Define in-scope user roles, permissions and support contacts.
- [ ] Define success measures, baseline, target, observation period and feedback cadence.
- [ ] Approve synthetic-data-only staging tests and the process for controlled production data onboarding.

**Exit evidence:** Signed pilot brief, workflow map, role matrix, acceptance scenarios and success-measure definitions.

## Gate 1 — Identity, tenant security and privacy

- [ ] Approve deployment region and identity-data residency, including backups, logs, support access and subprocessors.
- [ ] Approve privacy, contractual and regulatory requirements for the target pilot.
- [ ] Decide managed identity provider versus self-hosted identity operations; approve budget and expected active-user scale.
- [ ] Confirm email/password, enterprise SSO, MFA and account recovery requirements.
- [ ] Record provider decision and rejected alternatives in an ADR.
- [ ] Verify real access-token profile against the OPSFLOW verifier (RS256, typ=at+jwt, exact issuer/audience and trusted JWKS) or approve a separately tested provider adapter.
- [ ] Implement and test OIDC Authorization Code + PKCE, state and nonce validation, identity linking by immutable issuer/subject, secure HttpOnly cookies/server sessions, refresh rotation/reuse detection, logout/revocation, CSRF, MFA, recovery, rate limits and key rotation.
- [ ] Verify suspended users, inactive memberships, cross-tenant access and missing permissions fail closed.
- [ ] Complete privacy/data-retention review and incident/breach response ownership.

**Exit evidence:** Approved ADR and provider contract/configuration, security review, authentication integration/browser tests, tenant-isolation test results and privacy sign-off.

## Gate 2 — Core workflow usability

- [ ] Protected dashboard shows live, tenant-scoped current and upcoming work; no placeholder values presented as real data.
- [ ] Task list/detail/create/assign/update/comment/status actions enforce permission-aware controls and server-side authorization.
- [ ] Handover list/detail/draft/add-item/submit/per-item acknowledgement works for outgoing and incoming members.
- [ ] Handover revisions and successor amendments are visible; acknowledged source versions remain immutable.
- [ ] Incident intake/detail/status and corrective-action assignment/status screens work.
- [ ] Notification inbox is recipient-scoped and read-state changes work.
- [ ] Audit history is visible only to users with audit:read.
- [ ] Loading, empty, error, stale-version, forbidden and session-expiry states are usable and accessible.
- [ ] Keyboard navigation, focus visibility, semantic labels, contrast and reduced-motion behavior pass review.
- [ ] Mobile-width acknowledgement and core read workflows are usable in supported browsers.

**Exit evidence:** Reviewed UI acceptance recording/screenshots, permission matrix results, accessibility findings and resolved P0/P1 defects.

## Gate 3 — Automated verification

- [ ] Unit tests cover domain transitions and validation.
- [ ] PostgreSQL integration tests cover migrations, transactions, audit events and immutable handover revisions.
- [ ] HTTP E2E covers task → assignment/update → handover submit → item acknowledgement → notification/dashboard.
- [ ] Browser E2E covers login/session expiry/logout, navigation, task lifecycle, outgoing handover, incoming acknowledgement, amendments, incident follow-up and notifications.
- [ ] Browser tests cover denied permissions, cross-tenant isolation, stale versions and failed network/API requests.
- [ ] Clean-clone install, migration, API startup and web startup are verified from documented commands.
- [ ] CI passes on the exact PR head SHA and on the merged main commit.

**Exit evidence:** CI links tied to exact commit SHAs, test reports and clean-clone verification record.

## Gate 4 — Operations and recovery

- [ ] Production hosting, DNS, TLS, secret storage and environment separation are approved.
- [ ] Database backup schedule, encryption, access controls and retention are configured.
- [ ] Restore rehearsal is completed and timed; data integrity is checked after restore.
- [ ] Service owner approves RPO and RTO based on demonstrated restore results.
- [ ] Logs, metrics, traces and actionable alerts are configured without exposing tokens or unnecessary personal data.
- [ ] On-call/support ownership, escalation, incident response and customer communications are documented.
- [ ] Rollback and forward-fix procedures are tested.
- [ ] Capacity, dependency outage and rate-limit behavior are tested.

**Exit evidence:** Deployment record, restore rehearsal report, approved RPO/RTO, monitoring/alert test and support runbook.

## Gate 5 — Controlled pilot and go/no-go

- [ ] Pilot users complete agreed scenarios using approved data.
- [ ] Feedback is captured, triaged and linked to issues.
- [ ] No unresolved critical security, privacy, tenant-isolation or data-integrity defects remain.
- [ ] High-priority usability defects have accepted mitigations or fixes.
- [ ] Success measures are reviewed against the agreed baseline and target.
- [ ] Product owner, security owner and pilot sponsor record a go/no-go decision.

**Exit evidence:** Pilot results, defect disposition, measured outcomes and signed go/no-go decision.

## Current known blockers

- Production identity provider and session lifecycle are pending the service owner's residency, privacy, operating-model and budget decisions (issue #24).
- Protected live workflow screens and browser E2E are gated on a verified server-side session (issue #18).
- Clean-clone local startup on a developer machine remains unverified (issue #1).
- Backup/restore rehearsal, RPO/RTO approval, observability, accessibility review and real pilot validation remain outstanding.

## Current verified baseline

- Tenant-safe task, handover, incident, notification, dashboard and audit API foundations exist.
- PostgreSQL-backed API workflow E2E exists for task → handover → acknowledgement → notification/dashboard.
- Responsive Next.js workspace shell and module previews exist; they are not live operational screens.
- Handover submission/acknowledgement snapshots and successor amendments are immutable/versioned.
- The role creation API is merged in PR #73; its delivery is recorded in the progress tracker.
- This checklist does not convert any of the above into a production or pilot-readiness claim.
