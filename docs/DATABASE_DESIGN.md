# OPSFLOW — Conceptual Data Model

This is a starting model, not a finalized schema. Validate against real customer workflows before creating migrations.

## Tenant foundation
organizations(id, name, slug, status, timezone, created_at)  
users(id, email, display_name, auth_subject, status, created_at)  
organization_memberships(id, organization_id, user_id, status)  
roles(id, organization_id, name), permissions(id, key), role_permissions(role_id, permission_id), membership_roles(membership_id, role_id).

Enforce unique membership per organization/user and appropriate tenant-scoped uniqueness. Platform support roles must be explicit and tightly controlled.

## Organization structure
sites(id, organization_id, name, code, timezone, status)  
departments(id, organization_id, site_id nullable, name, code)  
locations(id, organization_id, site_id, department_id nullable, name, code).

Validate whether departments span sites and how location inheritance works.

## Operations
tasks(id, organization_id, site_id, department_id, title, description, status, priority, due_at, created_by, assigned_to, version)  
task_comments(id, organization_id, task_id, author_id, body, created_at)  
task_status_history(id, organization_id, task_id, from_status, to_status, actor_id, occurred_at)  
handovers(id, organization_id, site_id, department_id, shift_id nullable, outgoing_user_id, incoming_user_id nullable, status, summary, created_at, acknowledged_at)  
handover_items(id, organization_id, handover_id, linked_task_id nullable, title, details, priority, owner_id, status)  
incidents(id, organization_id, site_id, department_id, category, severity, description, status, reported_by, assigned_to, occurred_at, closed_at)  
corrective_actions(id, organization_id, incident_id, owner_id, due_at, status).

## Later modules
Workforce: employee_profiles, shifts, shift_assignments, availability.  
Inventory: inventory_items, stock_locations, stock_movements, shortage_records.  
Assets: assets, maintenance_work_orders, inspections.  
Quality: checklists, checklist_runs, checklist_responses.  
Shared: notifications, attachments metadata, audit_logs, workflow_definitions, workflow_runs, integration_connections, outbox_events.

## Data rules
Tenant-owned rows carry organization_id or are provably scoped through a tenant-owned parent. Use foreign keys and composite constraints to prevent cross-tenant references. Index common filters such as organization, site, department, status, due_at and created_at. Store timestamps as timestamptz in UTC; retain timezone for display and scheduling. Use numeric/decimal for exact quantities and money with explicit units/currency. Define archival, deletion and retention policies.

## Isolation
Application authorization is mandatory. Consider PostgreSQL RLS as defense in depth. If used, set tenant context safely per transaction and ensure connection pooling cannot leak context. Test every data path for cross-tenant access.

## Attachments and migrations
Store binaries in private object storage, not database rows. Validate file type/size, scan for malware and issue short-lived signed URLs after authorization. Every schema change uses a reviewed migration. Test fresh setup and upgrades; never rewrite migrations already applied in shared environments.
