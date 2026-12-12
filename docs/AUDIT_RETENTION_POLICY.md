# OPSFLOW — Audit Event Retention and Lifecycle

**Status:** Interim engineering policy; retention duration is intentionally undecided.  
**Applies to:** Tenant-scoped `AuditEvent` records and future audit exports/archives.

## Purpose

Audit events provide an accountability trail for security-sensitive and administrative actions. They may be needed for incident investigation, customer governance, contractual obligations and regulatory evidence. Retention must therefore be an explicit product and deployment decision, not an accidental consequence of database defaults.

## Current implementation

The current Prisma `AuditEvent` model stores:

- tenant organization ID;
- optional actor user ID;
- action, target type and target ID;
- JSON metadata;
- creation timestamp.

It has indexes for tenant/time and tenant/target lookup. The organization relation currently uses `onDelete: Cascade`; the actor relation uses `onDelete: SetNull`.

## Interim rules

1. Do not add an automatic TTL, scheduled purge, or hard-delete endpoint until a retention schedule is approved for the deployment and customer contract.
2. Do not claim that audit events are immutable or tamper-proof. The current schema and database permissions have not established cryptographic integrity or append-only enforcement.
3. Product workflows must not silently delete audit events as a side effect of ordinary user, membership, role, or target-record deletion.
4. Audit metadata must be allowlisted and minimized. Never store passwords, access/refresh tokens, session cookies, API keys, payment credentials, or unnecessary personal/sensitive data.
5. Restrict audit read access by tenant and explicit permission. Administrative access and exports must themselves be auditable.
6. Actor deletion should preserve the event and null the actor reference, as the current `SetNull` relation does.
7. Organization deletion and tenant offboarding must use a deliberate lifecycle process. The current organization cascade can erase the tenant's audit events; this behavior must not be treated as an approved retention policy.
8. Backups, replicas, exports and archives must be included in any future retention and deletion schedule.

## Decisions required before production

For each deployment/customer segment, product and legal/security owners must determine:

- applicable jurisdictions, regulatory obligations and contractual requirements;
- minimum and maximum retention periods by event category;
- whether audit data must be retained after tenant termination and under what lawful basis;
- data residency, encryption, key ownership and access controls;
- export format, customer access, evidence integrity and archive retrieval objectives;
- deletion approval, legal hold, backup expiry and verifiable purge procedure.

No fixed number of days or years is specified here because OPSFLOW does not yet have confirmed deployment jurisdictions, customer contracts or legal requirements. A universal period would be invented and potentially unsafe.

## Required engineering follow-up

Before production launch:

- replace the organization cascade with an approved tenant offboarding/archive lifecycle if required by the retention decision;
- add append-only or tightly permissioned database controls and integrity monitoring appropriate to the threat model;
- implement tenant-scoped audit query/export permissions and audit those operations;
- implement a reviewed retention job only after policy approval, with dry-run, legal-hold, approval, metrics and recoverability controls;
- test deletion, archive, export and restore behavior, including backup expiry;
- document the approved schedule and owner in a versioned ADR/policy update.

This document is a conservative interim engineering position, not legal advice or a statement of regulatory compliance.
