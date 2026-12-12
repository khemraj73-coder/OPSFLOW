import { PrismaService } from '../database/prisma.service';
import { TenantContext } from '../auth/auth.types';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'membership-a',
    userId: 'user-a',
    permissionKeys: ['audit:read'],
  };
  const findMany = jest.fn().mockResolvedValue([]);
  const prisma = { auditEvent: { findMany } } as unknown as PrismaService;
  const service = new AuditService(prisma);

  beforeEach(() => jest.clearAllMocks());

  it('scopes every audit read to the active organization and returns a safe event projection', async () => {
    await service.listEvents(tenant);
    expect(findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org-a' },
      select: {
        id: true,
        actorUserId: true,
        action: true,
        targetType: true,
        targetId: true,
        metadata: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
      skip: 0,
    });
  });

  it('applies exact action and target filters without dropping tenant scope', async () => {
    await service.listEvents(tenant, { action: 'handover.submitted', targetType: 'handover', limit: 25, offset: 50 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { organizationId: 'org-a', action: 'handover.submitted', targetType: 'handover' },
      take: 25,
      skip: 50,
    }));
  });

  it('clamps service pagination defensively', async () => {
    await service.listEvents(tenant, { limit: 1000, offset: 100_000 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 100, skip: 10_000 }));
  });
});
