import { GUARDS_METADATA } from '@nestjs/common/constants';
import { TenantContext } from '../auth/auth.types';
import { REQUIRED_PERMISSIONS } from '../auth/permissions.decorator';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { TenantDirectoryService } from './tenant-directory.service';
import { TenantDirectoryController } from './tenant-directory.controller';

describe('TenantDirectoryController', () => {
  const tenant: TenantContext = {
    organizationId: 'organization-a',
    membershipId: 'membership-a',
    userId: 'user-a',
    permissionKeys: ['sites:read', 'departments:read', 'locations:read'],
  };

  const directory = {
    listSites: jest.fn().mockResolvedValue([{ id: 'site-a' }]),
    listDepartments: jest.fn().mockResolvedValue([{ id: 'department-a' }]),
    listLocations: jest.fn().mockResolvedValue([{ id: 'location-a' }]),
  };

  const controller = new TenantDirectoryController(
    directory as unknown as TenantDirectoryService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('applies the tenant access guard at controller level', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, TenantDirectoryController);
    expect(guards).toContain(TenantAccessGuard);
  });

  it.each([
    ['listSites', 'sites:read'],
    ['listDepartments', 'departments:read'],
    ['listLocations', 'locations:read'],
  ] as const)('requires %s permission policy', (method, permission) => {
    const handler = TenantDirectoryController.prototype[method];
    expect(Reflect.getMetadata(REQUIRED_PERMISSIONS, handler)).toEqual([permission]);
  });

  it('passes the server-resolved tenant context to each directory read', async () => {
    await controller.listSites(tenant);
    await controller.listDepartments(tenant);
    await controller.listLocations(tenant);

    expect(directory.listSites).toHaveBeenCalledWith(tenant);
    expect(directory.listDepartments).toHaveBeenCalledWith(tenant);
    expect(directory.listLocations).toHaveBeenCalledWith(tenant);
  });
});
