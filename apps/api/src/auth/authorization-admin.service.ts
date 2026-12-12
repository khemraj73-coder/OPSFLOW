import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantContext } from './auth.types';
import { PERMISSION_CATALOG } from './permission-catalog';
import { PrismaService } from '../database/prisma.service';

const VALID_MEMBERSHIP_STATUSES = new Set(['active', 'suspended', 'removed']);

@Injectable()
export class AuthorizationAdminService {
  constructor(private readonly prisma: PrismaService) {}

  listMembers(
    tenant: TenantContext,
    filters: { status?: string; limit?: number; offset?: number } = {},
  ) {
    return this.prisma.membership.findMany({
      where: {
        organizationId: tenant.organizationId,
        ...(filters.status ? { status: filters.status } : {}),
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
        user: { select: { id: true, email: true, displayName: true, status: true } },
        roles: { select: { role: { select: { id: true, name: true } } } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(filters.limit ?? 50, 1), 100),
      skip: Math.min(Math.max(filters.offset ?? 0, 0), 10_000),
    });
  }

  listRoles(tenant: TenantContext, filters: { limit?: number; offset?: number } = {}) {
    return this.prisma.role.findMany({
      where: { organizationId: tenant.organizationId },
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
        permissions: {
          select: { permission: { select: { key: true, description: true } } },
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: Math.min(Math.max(filters.limit ?? 50, 1), 100),
      skip: Math.min(Math.max(filters.offset ?? 0, 0), 10_000),
    });
  }

  listPermissionCatalog() {
    return PERMISSION_CATALOG;
  }

  async seedPermissionCatalog(): Promise<number> {
    for (const permission of PERMISSION_CATALOG) {
      await this.prisma.permission.upsert({
        where: { key: permission.key },
        create: permission,
        update: { description: permission.description },
      });
    }
    return PERMISSION_CATALOG.length;
  }

  async createRole(
    tenant: TenantContext,
    input: { name: string; description?: string | null },
  ) {
    const name = input.name.trim();
    const description = input.description?.trim() || null;
    if (!name || name.length > 80) {
      throw new BadRequestException('Role name must contain 1 to 80 characters');
    }
    if (description && description.length > 255) {
      throw new BadRequestException('Role description must not exceed 255 characters');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const role = await tx.role.create({
          data: {
            organizationId: tenant.organizationId,
            name,
            description,
          },
          select: { id: true, name: true, description: true, createdAt: true },
        });
        await this.writeAudit(tx, tenant, 'role.created', 'role', role.id, { name });
        return role;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A role with this name already exists in this organization');
      }
      throw error;
    }
  }

  async assignRoleToMembership(
    tenant: TenantContext,
    membershipId: string,
    roleId: string,
  ): Promise<{ assigned: boolean }> {
    return this.prisma.$transaction(async (tx) => {
      const [membership, role] = await Promise.all([
        tx.membership.findFirst({
          where: { id: membershipId, organizationId: tenant.organizationId },
          select: { id: true },
        }),
        tx.role.findFirst({
          where: { id: roleId, organizationId: tenant.organizationId },
          select: { id: true },
        }),
      ]);

      if (!membership || !role) {
        throw new NotFoundException('Membership or role was not found in this organization');
      }

      const existing = await tx.membershipRole.findUnique({
        where: { membershipId_roleId: { membershipId, roleId } },
        select: { membershipId: true },
      });
      if (existing) return { assigned: false };

      await tx.membershipRole.create({
        data: {
          organizationId: tenant.organizationId,
          membershipId,
          roleId,
        },
      });
      await this.writeAudit(tx, tenant, 'membership.role.assigned', 'membership', membershipId, {
        roleId,
      });
      return { assigned: true };
    });
  }

  async setRolePermissions(
    tenant: TenantContext,
    roleId: string,
    permissionKeys: string[],
  ): Promise<{ permissionKeys: string[] }> {
    const uniqueKeys = [...new Set(permissionKeys)].sort();

    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.findFirst({
        where: { id: roleId, organizationId: tenant.organizationId },
        select: { id: true },
      });
      if (!role) throw new NotFoundException('Role was not found in this organization');

      const permissions = await tx.permission.findMany({
        where: { key: { in: uniqueKeys } },
        select: { id: true, key: true },
      });
      if (permissions.length !== uniqueKeys.length) {
        throw new NotFoundException('One or more permission keys are not in the permission catalog');
      }

      await tx.rolePermission.deleteMany({
        where: { organizationId: tenant.organizationId, roleId },
      });
      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({
            organizationId: tenant.organizationId,
            roleId,
            permissionId: permission.id,
          })),
        });
      }
      await this.writeAudit(tx, tenant, 'role.permissions.updated', 'role', roleId, {
        permissionKeys: uniqueKeys,
      });
      return { permissionKeys: uniqueKeys };
    });
  }

  async updateMembershipStatus(
    tenant: TenantContext,
    membershipId: string,
    status: string,
  ): Promise<{ status: string }> {
    if (!VALID_MEMBERSHIP_STATUSES.has(status)) {
      throw new BadRequestException('Unsupported membership status');
    }

    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.membership.findFirst({
        where: { id: membershipId, organizationId: tenant.organizationId },
        select: { id: true, status: true },
      });
      if (!membership) throw new NotFoundException('Membership was not found in this organization');
      if (membership.status === status) return { status };

      await tx.membership.update({
        where: { id: membership.id },
        data: { status },
      });
      await this.writeAudit(tx, tenant, 'membership.status.updated', 'membership', membershipId, {
        from: membership.status,
        to: status,
      });
      return { status };
    });
  }

  private async writeAudit(
    tx: Prisma.TransactionClient,
    tenant: TenantContext,
    action: string,
    targetType: string,
    targetId: string,
    metadata: Prisma.InputJsonObject,
  ): Promise<void> {
    await tx.auditEvent.create({
      data: {
        organizationId: tenant.organizationId,
        actorUserId: tenant.userId,
        action,
        targetType,
        targetId,
        metadata,
      },
    });
  }
}
