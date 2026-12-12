import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedRequest } from './authenticated-request';
import { REQUIRED_PERMISSIONS } from './permissions.decorator';

@Injectable()
export class TenantAccessGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = request.user;

    if (!principal?.userId || !principal.authSubject) {
      throw new UnauthorizedException('Authentication is required');
    }

    const organizationParam = request.params.organizationId;
    const organizationId = Array.isArray(organizationParam)
      ? organizationParam[0]
      : organizationParam;

    if (!organizationId) {
      throw new BadRequestException('An organization context is required');
    }

    const membership = await this.prisma.membership.findFirst({
      where: {
        organizationId,
        userId: principal.userId,
        status: 'active',
        user: { is: { status: 'active' } },
      },
      select: {
        id: true,
        roles: {
          select: {
            role: {
              select: {
                permissions: {
                  select: {
                    permission: { select: { key: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('Active organization membership is required');
    }

    const permissionKeys: string[] = [
      ...new Set(
        membership.roles.flatMap((membershipRole) =>
          membershipRole.role.permissions.map(
            (rolePermission) => rolePermission.permission.key,
          ),
        ),
      ),
    ];

    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredPermissions.length === 0) {
      throw new ForbiddenException('No permission policy is configured');
    }

    const hasAllPermissions = requiredPermissions.every((permission) =>
      permissionKeys.includes(permission),
    );

    if (!hasAllPermissions) {
      throw new ForbiddenException('Required permission is missing');
    }

    request.tenantContext = {
      organizationId,
      membershipId: membership.id,
      userId: principal.userId,
      permissionKeys,
    };

    return true;
  }
}
