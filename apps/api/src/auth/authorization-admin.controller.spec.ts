import { GUARDS_METADATA } from '@nestjs/common/constants';
import { TenantContext } from './auth.types';
import { AuthorizationAdminService } from './authorization-admin.service';
import { AuthorizationAdminController } from './authorization-admin.controller';
import { TenantAccessGuard } from './tenant-access.guard';
import { REQUIRED_PERMISSIONS } from './permissions.decorator';

describe('AuthorizationAdminController', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'admin-membership',
    userId: 'admin-user',
    permissionKeys: ['roles:manage', 'members:manage'],
  };
  const service = {
    assignRoleToMembership: jest.fn().mockResolvedValue({ assigned: true }),
    setRolePermissions: jest.fn().mockResolvedValue({ permissionKeys: ['tasks:read'] }),
    updateMembershipStatus: jest.fn().mockResolvedValue({ status: 'suspended' }),
    listAuditEvents: jest.fn().mockResolvedValue([]),
  };
  const controller = new AuthorizationAdminController(
    service as unknown as AuthorizationAdminService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('passes tenant-scoped filters to audit event listing', async () => {
    await controller.listAuditEvents(tenant, 'work_item.created', 'work_item', 'item-a', '25', '50');
    expect(service.listAuditEvents).toHaveBeenCalledWith(tenant, {
      action: 'work_item.created',
      targetType: 'work_item',
      targetId: 'item-a',
      limit: 25,
      offset: 50,
    });
  });

  it('rejects invalid audit pagination and overlong filters', () => {
    expect(() => controller.listAuditEvents(tenant, undefined, undefined, undefined, '101')).toThrow(
      'limit must be an integer between 1 and 100',
    );
    expect(() => controller.listAuditEvents(tenant, 'x'.repeat(121))).toThrow(
      'action must not exceed 120 characters',
    );
  });

  it('applies the tenant access guard to every administrative route', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, AuthorizationAdminController)).toContain(
      TenantAccessGuard,
    );
  });

  it.each([
    ['assignRole', 'roles:manage'],
    ['setRolePermissions', 'roles:manage'],
    ['updateMembershipStatus', 'members:manage'],
    ['listAuditEvents', 'audit:read'],
  ] as const)('requires %s permission', (method, permission) => {
    expect(
      Reflect.getMetadata(
        REQUIRED_PERMISSIONS,
        AuthorizationAdminController.prototype[method],
      ),
    ).toEqual([permission]);
  });

  it('passes the guard-created tenant context to role assignment', async () => {
    await controller.assignRole(tenant, 'member-a', 'role-a');
    expect(service.assignRoleToMembership).toHaveBeenCalledWith(
      tenant,
      'member-a',
      'role-a',
    );
  });

  it('validates permission keys before updating a role', async () => {
    expect(() =>
      controller.setRolePermissions(tenant, 'role-a', { permissionKeys: ['tasks:read', 42] }),
    ).toThrow('permissionKeys must be an array of non-empty strings');
    expect(service.setRolePermissions).not.toHaveBeenCalled();
  });

  it('passes validated permission keys to the service', async () => {
    await controller.setRolePermissions(tenant, 'role-a', {
      permissionKeys: ['tasks:read'],
    });
    expect(service.setRolePermissions).toHaveBeenCalledWith(tenant, 'role-a', ['tasks:read']);
  });

  it('validates membership status before updating a member', async () => {
    expect(() =>
      controller.updateMembershipStatus(tenant, 'member-a', { status: null }),
    ).toThrow('status must be one of: active, suspended, removed');
    expect(service.updateMembershipStatus).not.toHaveBeenCalled();
  });

  it('passes the requested membership status to the service', async () => {
    await controller.updateMembershipStatus(tenant, 'member-a', { status: 'suspended' });
    expect(service.updateMembershipStatus).toHaveBeenCalledWith(
      tenant,
      'member-a',
      'suspended',
    );
  });
});
