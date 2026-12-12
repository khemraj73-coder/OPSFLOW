import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TenantContext } from './auth.types';
import { AuthorizationAdminService } from './authorization-admin.service';

describe('AuthorizationAdminService', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'admin-membership',
    userId: 'admin-user',
    permissionKeys: ['roles:manage', 'members:manage'],
  };
  const tx = {
    membership: { findFirst: jest.fn(), update: jest.fn() },
    role: { findFirst: jest.fn() },
    membershipRole: { findUnique: jest.fn(), create: jest.fn() },
    permission: { findMany: jest.fn(), upsert: jest.fn() },
    rolePermission: { deleteMany: jest.fn(), createMany: jest.fn() },
    auditEvent: { create: jest.fn(), findMany: jest.fn() },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
  } as unknown as PrismaService;
  const service = new AuthorizationAdminService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(
      (callback: (client: typeof tx) => unknown) => callback(tx),
    );
  });

  it('lists audit events only within the active organization with stable pagination', async () => {
    tx.auditEvent.findMany.mockResolvedValue([]);
    await service.listAuditEvents(tenant, {
      action: 'work_item.created',
      targetType: 'work_item',
      targetId: 'item-a',
      limit: 25,
      offset: 50,
    });
    expect(tx.auditEvent.findMany).toHaveBeenCalledWith({
      where: {
        organizationId: 'org-a',
        action: 'work_item.created',
        targetType: 'work_item',
        targetId: 'item-a',
      },
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        actorUserId: true,
        metadata: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 25,
      skip: 50,
    });
  });

  it('refuses to assign a role from another organization', async () => {
    tx.membership.findFirst.mockResolvedValue({ id: 'member-a' });
    tx.role.findFirst.mockResolvedValue(null);

    await expect(
      service.assignRoleToMembership(tenant, 'member-a', 'foreign-role'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.membershipRole.create).not.toHaveBeenCalled();
    expect(tx.auditEvent.create).not.toHaveBeenCalled();
  });

  it('assigns a same-organization role and writes an audit event', async () => {
    tx.membership.findFirst.mockResolvedValue({ id: 'member-a' });
    tx.role.findFirst.mockResolvedValue({ id: 'role-a' });
    tx.membershipRole.findUnique.mockResolvedValue(null);
    tx.membershipRole.create.mockResolvedValue({});
    tx.auditEvent.create.mockResolvedValue({});

    await expect(
      service.assignRoleToMembership(tenant, 'member-a', 'role-a'),
    ).resolves.toEqual({ assigned: true });
    expect(tx.membershipRole.create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-a',
        membershipId: 'member-a',
        roleId: 'role-a',
      },
    });
    expect(tx.auditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-a',
          actorUserId: 'admin-user',
          action: 'membership.role.assigned',
        }),
      }),
    );
  });

  it('does not duplicate an existing role assignment', async () => {
    tx.membership.findFirst.mockResolvedValue({ id: 'member-a' });
    tx.role.findFirst.mockResolvedValue({ id: 'role-a' });
    tx.membershipRole.findUnique.mockResolvedValue({ membershipId: 'member-a' });

    await expect(
      service.assignRoleToMembership(tenant, 'member-a', 'role-a'),
    ).resolves.toEqual({ assigned: false });
    expect(tx.auditEvent.create).not.toHaveBeenCalled();
  });

  it('rejects a role permission update for a role outside the tenant', async () => {
    tx.role.findFirst.mockResolvedValue(null);

    await expect(
      service.setRolePermissions(tenant, 'foreign-role', ['tasks:read']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.rolePermission.deleteMany).not.toHaveBeenCalled();
  });

  it('rejects unsupported membership statuses as a bad request', async () => {
    await expect(
      service.updateMembershipStatus(tenant, 'member-a', 'deleted'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('writes audit history when membership status changes', async () => {
    tx.membership.findFirst.mockResolvedValue({ id: 'member-a', status: 'active' });
    tx.membership.update.mockResolvedValue({});
    tx.auditEvent.create.mockResolvedValue({});

    await expect(
      service.updateMembershipStatus(tenant, 'member-a', 'suspended'),
    ).resolves.toEqual({ status: 'suspended' });
    expect(tx.auditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'membership.status.updated',
          metadata: { from: 'active', to: 'suspended' },
        }),
      }),
    );
  });
});
