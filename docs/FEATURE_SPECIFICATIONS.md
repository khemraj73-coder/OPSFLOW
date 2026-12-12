# OPSFLOW — Feature Specifications

## Global requirements
Every feature is tenant-scoped, server-authorized, auditable where consequential, responsive, accessible and tested. Lists/details need loading, empty, error and unauthorized states.

## Operations dashboard — MVP
Filters: site, department, time window and status. Show open/overdue tasks, active incidents and handovers awaiting acknowledgement, plus prioritized work queue with owner, due time and age. Display data freshness. All metrics must derive from authorized real records; no fake production metrics.

## Tasks — MVP
Create, assign, prioritize, comment, attach evidence and transition status. Suggested states: draft → open → in_progress → blocked → completed; cancelled where authorized. Record actor/time for transitions. Validate transitions server-side. Concurrent updates must not silently overwrite each other.

## Digital handover — MVP
Select site, department and shift/window. Capture summary, blockers, risks and pending actions. Link open tasks/incidents rather than duplicating authoritative state. Add handover-only notes with owner/priority. Submit and acknowledge with identity and timestamp. Corrections after submission are appended and audited. Acknowledgement must not erase unresolved items.

## Incidents — MVP
Capture category, severity, location, time, description and reporter. Assign owner/investigator, track corrective actions and closure. Restrict sensitive categories. Audit severity changes and closure.

## Notifications — MVP
In-app notifications for assignments, mentions, due dates, escalations and acknowledgement. Notifications are not source of truth. Use idempotency to avoid duplicate delivery.

## Workforce — Phase 2
Rosters, availability, shift assignments and qualification records. Payroll and sensitive HR workflows require separate requirements and legal review.

## Inventory — Phase 2
Items, units, stock locations, receipts, issues, transfers, adjustments and shortage reports. Preserve stock movement history; never silently overwrite balances. Validate unit conversions.

## Assets and quality — Phase 2
Asset register, location, inspections, maintenance work orders, downtime and service history. Configurable checklists, evidence, non-conformance and corrective actions. Do not claim regulatory compliance without jurisdiction-specific validation.

## Reports — Phase 2+
Document metric definitions, filters, timezone, freshness and source records. Reconcile aggregates with source data. Export permissions must match record permissions.

## Automation and integrations — Phase 3
Trigger/action workflows with permission checks, audit history, retries, idempotency and human approval for high-impact actions.

## AI — Phase 4
Permission-aware search, handover summaries, report drafts and recommendations. AI output is labeled and reviewable; see docs/AI_INSTRUCTIONS.md.
