import { PrismaService } from '../database/prisma.service';
import { TenantContext } from '../auth/auth.types';
import { TenantDirectoryService } from './tenant-directory.service';

describe('TenantDirectoryService', () => {
  const tenant: TenantContext = {
    organizationId: 'org-authorized',
    membershipId: 'membership-authorized',
    userId: 'user-authorized',
    permissionKeys: ['sites:read', 'departments:read', 'locations:read'],
  };
  const prisma = {
    site: { findMany: jest.fn() },
    department: { findMany: jest.fn() },
    location: { findMany: jest.fn() },
  } as unknown as PrismaService;
  const service = new TenantDirectoryService(prisma);

  beforeEach(() => jest.clearAllMocks());

  it('scopes site reads to the authorized organization', async () => {
    await service.listSites(tenant);
    expect(prisma.site.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: 'org-authorized' } }),
    );
  });

  it('scopes department reads to the authorized organization', async () => {
    await service.listDepartments(tenant);
    expect(prisma.department.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: 'org-authorized' } }),
    );
  });

  it('scopes location reads to the authorized organization', async () => {
    await service.listLocations(tenant);
    expect(prisma.location.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: 'org-authorized' } }),
    );
  });
});
