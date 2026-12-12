export interface PermissionDefinition {
  key: string;
  description: string;
}

/**
 * Stable, application-owned permission keys. Organizations may create roles
 * and assign these permissions, but cannot invent permission capabilities.
 */
export const PERMISSION_CATALOG: readonly PermissionDefinition[] = [
  { key: 'organization:read', description: 'View organization settings and profile' },
  { key: 'organization:update', description: 'Update organization settings and profile' },
  { key: 'members:read', description: 'View organization memberships' },
  { key: 'members:manage', description: 'Invite, suspend and manage organization members' },
  { key: 'roles:read', description: 'View organization roles and permissions' },
  { key: 'roles:manage', description: 'Create roles and assign permissions or members' },
  { key: 'audit:read', description: 'View organization audit events and metadata' },
  { key: 'sites:read', description: 'View organization sites' },
  { key: 'sites:manage', description: 'Manage organization sites' },
  { key: 'departments:read', description: 'View organization departments' },
  { key: 'departments:manage', description: 'Manage organization departments' },
  { key: 'locations:read', description: 'View organization locations' },
  { key: 'locations:manage', description: 'Manage organization locations' },
  { key: 'tasks:read', description: 'View operational tasks' },
  { key: 'tasks:manage', description: 'Create and manage operational tasks' },
  { key: 'handover:read', description: 'View digital handovers' },
  { key: 'handover:manage', description: 'Create and manage digital handovers' },
  { key: 'incidents:read', description: 'View operational incidents' },
  { key: 'incidents:manage', description: 'Create and manage operational incidents' },
  { key: 'notifications:read', description: 'View own in-app notifications' },
  { key: 'dashboard:read', description: 'View organization operations dashboard' },
] as const;
