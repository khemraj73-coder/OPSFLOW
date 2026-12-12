import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TenantContext } from './auth.types';
import { AuthorizationAdminService } from './authorization-admin.service';
import { PERMISSION_CATALOG } from './permission-catalog';

describe('AuthorizationAdminService', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'admin-membership',
    userId: 'admin-user',
    permissionKeys: ['roles:manage', 'members:manage'],
  };
  const tx = {
    membership: { findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    role: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn() },
    membershipRole: { findUnique: jest.fn(), create: jest.fn() },
    permission: { findMany: jest.fn(), upsert: jest.fn() },
    rolePermission: { deleteMany: jest.fn(), createMany: jest.fn() },
    auditEvent: { create: jest.fn() },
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

  it('lists members within the active organization with status and pagination filters', async () => {
    tx.membership.findMany.mockResolvedValue([]);
    await service.listMembers(tenant, { status: 'active', limit: 25, offset: 50 });
    expect(tx.membership.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { organizationId: 'org-a', status: 'active' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 25,
      skip: 50,
    }));
  });

  it('lists roles within the active organization with permission descriptions', async () => {
    tx.role.findMany.mockResolvedValue([]);
    await service.listRoles(tenant, { limit: 20, offset: 10 });
    expect(tx.role.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { organizationId: 'org-a' },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 20,
      skip: 10,
    }));
  });

  it('returns the application-owned permission catalog', () => {
    expect(service.listPermissionCatalog()).toEqual(PERMISSION_CATALOG);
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

  it('creates a tenant role and writes its audit event transactionally', async () => {
    tx.role.create.mockResolvedValue({
      id: 'role-new',
      name: 'Shift Lead',
      description: 'Operations supervisor',
      createdAt: new Date('2026-12-12T00:00:00.000Z'),
    });
    tx.auditEvent.create.mockResolvedValue({});

    await service.createRole(tenant, {
      name: ' Shift Lead ',
      description: ' Operations supervisor ',
    });

    expect(tx.role.create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-a',
        name: 'Shift Lead',
        description: 'Operations supervisor',
      },
      select: { id: true, name: true, description: true, createdAt: true },
    });
    expect(tx.auditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-a',
          actorUserId: 'admin-user',
          action: 'role.created',
          targetType: 'role',
          targetId: 'role-new',
          metadata: { name: 'Shift Lead' },
        }),
      }),
    );
  });

  it('rejects invalid role names and descriptions before opening a transaction', async () => {
    await expect(service.createRole(tenant, { name: '   ' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.createRole(tenant, { name: 'x'.repeat(81) })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.createRole(tenant, { name: 'Valid', description: 'x'.repeat(256) })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns a conflict when a role name already exists in the tenant', async () => {
    const duplicate = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });
    (prisma.$transaction as jest.Mock).mockRejectedValue(duplicate);

    await expect(service.createRole(tenant, { name: 'Shift Lead' })).rejects.toBeInstanceOf(ConflictException);
  });
});