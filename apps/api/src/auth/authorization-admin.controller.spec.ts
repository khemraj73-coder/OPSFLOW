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
    listMembers: jest.fn().mockResolvedValue([]),
    listRoles: jest.fn().mockResolvedValue([]),
    listPermissionCatalog: jest.fn().mockReturnValue([]),
    assignRoleToMembership: jest.fn().mockResolvedValue({ assigned: true }),
    setRolePermissions: jest.fn().mockResolvedValue({ permissionKeys: ['tasks:read'] }),
    updateMembershipStatus: jest.fn().mockResolvedValue({ status: 'suspended' }),
    listMembers: jest.fn().mockResolvedValue([]),
    listRoles: jest.fn().mockResolvedValue([]),
    listPermissionCatalog: jest.fn().mockReturnValue([]),
  };
  const controller = new AuthorizationAdminController(
    service as unknown as AuthorizationAdminService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('applies the tenant access guard to every administrative route', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, AuthorizationAdminController)).toContain(
      TenantAccessGuard,
    );
  });

  it.each([
    ['listMembers', 'members:read'],
    ['listRoles', 'roles:read'],
    ['listPermissionCatalog', 'roles:read'],
    ['assignRole', 'roles:manage'],
    ['setRolePermissions', 'roles:manage'],
    ['updateMembershipStatus', 'members:manage'],
    ['listMembers', 'members:read'],
    ['listRoles', 'roles:read'],
    ['listPermissionCatalog', 'roles:read'],
  ] as const)('requires %s permission', (method, permission) => {
    expect(
      Reflect.getMetadata(
        REQUIRED_PERMISSIONS,
        AuthorizationAdminController.prototype[method],
      ),
    ).toEqual([permission]);
  });

  it('requires explicit read permissions for member and role directories', () => {
    expect(Reflect.getMetadata(REQUIRED_PERMISSIONS, AuthorizationAdminController.prototype.listMembers)).toEqual(['members:read']);
    expect(Reflect.getMetadata(REQUIRED_PERMISSIONS, AuthorizationAdminController.prototype.listRoles)).toEqual(['roles:read']);
    expect(Reflect.getMetadata(REQUIRED_PERMISSIONS, AuthorizationAdminController.prototype.listPermissionCatalog)).toEqual(['roles:read']);
  });

  it('passes validated member and role filters to the service', async () => {
    await controller.listMembers(tenant, 'active', '25', '50');
    await controller.listRoles(tenant, '20', '10');
    expect(service.listMembers).toHaveBeenCalledWith(tenant, { status: 'active', limit: 25, offset: 50 });
    expect(service.listRoles).toHaveBeenCalledWith(tenant, { limit: 20, offset: 10 });
    expect(controller.listPermissionCatalog()).toEqual([]);
    expect(service.listPermissionCatalog).toHaveBeenCalled();
  });

  it('rejects invalid member status and pagination', () => {
    expect(() => controller.listMembers(tenant, 'deleted')).toThrow(
      'status must be one of: active, suspended, removed',
    );
    expect(() => controller.listRoles(tenant, '101')).toThrow(
      'limit must be an integer between 1 and 100',
    );
  });

  it('validates list query bounds and passes filters to the member service', async () => {
    await controller.listMembers(tenant, 'active', '20', '40');
    expect(service.listMembers).toHaveBeenCalledWith(tenant, { status: 'active', limit: 20, offset: 40 });
    expect(() => controller.listMembers(tenant, undefined, '0')).toThrow('limit must be an integer between 1 and 100');
    expect(() => controller.listRoles(tenant, undefined, '-1')).toThrow('offset must be an integer between 0 and 10000');
    expect(() => controller.listMembers(tenant, 'all')).toThrow('status must be one of: active, suspended, removed');
  });

  it('passes tenant context and bounded pagination to role listing', async () => {
    await controller.listRoles(tenant, '10', '5');
    expect(service.listRoles).toHaveBeenCalledWith(tenant, { limit: 10, offset: 5 });
    expect(controller.listPermissionCatalog()).toEqual([]);
    expect(service.listPermissionCatalog).toHaveBeenCalled();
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
