import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthorizationAdminService } from './authorization-admin.service';
import { CurrentTenant } from './current-context.decorators';
import { TenantContext } from './auth.types';
import { RequirePermissions } from './permissions.decorator';
import { TenantAccessGuard } from './tenant-access.guard';

@Controller('organizations/:organizationId')
@UseGuards(TenantAccessGuard)
export class AuthorizationAdminController {
  constructor(private readonly authorizationAdmin: AuthorizationAdminService) {}

  @Get('members')
  @RequirePermissions('members:read')
  listMembers(
    @CurrentTenant() tenant: TenantContext,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    if (status !== undefined && !['active', 'suspended', 'removed'].includes(status)) {
      throw new BadRequestException('status must be one of: active, suspended, removed');
    }
    return this.authorizationAdmin.listMembers(tenant, {
      status,
      limit: this.parseListNumber(limit, 'limit', 1, 100, 50),
      offset: this.parseListNumber(offset, 'offset', 0, 10_000, 0),
    });
  }

  @Get('roles')
  @RequirePermissions('roles:read')
  listRoles(
    @CurrentTenant() tenant: TenantContext,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.authorizationAdmin.listRoles(tenant, {
      limit: this.parseListNumber(limit, 'limit', 1, 100, 50),
      offset: this.parseListNumber(offset, 'offset', 0, 10_000, 0),
    });
  }

  @Get('permissions')
  @RequirePermissions('roles:read')
  listPermissionCatalog() {
    return this.authorizationAdmin.listPermissionCatalog();
  }

  private parseListNumber(
    value: string | undefined,
    name: string,
    minimum: number,
    maximum: number,
    fallback: number,
  ): number {
    if (value === undefined) return fallback;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
      throw new BadRequestException(`${name} must be an integer between ${minimum} and ${maximum}`);
    }
    return parsed;
  }

  @Post('roles')
  @RequirePermissions('roles:manage')
  createRole(
    @CurrentTenant() tenant: TenantContext,
    @Body() body: { name?: unknown; description?: unknown },
  ) {
    if (typeof body?.name !== 'string') {
      throw new BadRequestException('name must be a non-empty string');
    }
    if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
      throw new BadRequestException('description must be a string');
    }
    return this.authorizationAdmin.createRole(tenant, {
      name: body.name,
      description: typeof body.description === 'string' ? body.description : null,
    });
  }

  @Post('members/:membershipId/roles/:roleId')
  @RequirePermissions('roles:manage')
  assignRole(
    @CurrentTenant() tenant: TenantContext,
    @Param('membershipId') membershipId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.authorizationAdmin.assignRoleToMembership(tenant, membershipId, roleId);
  }

  @Put('roles/:roleId/permissions')
  @RequirePermissions('roles:manage')
  setRolePermissions(
    @CurrentTenant() tenant: TenantContext,
    @Param('roleId') roleId: string,
    @Body() body: { permissionKeys?: unknown },
  ) {
    if (
      !Array.isArray(body?.permissionKeys) ||
      !body.permissionKeys.every((key): key is string => typeof key === 'string' && key.length > 0)
    ) {
      throw new BadRequestException('permissionKeys must be an array of non-empty strings');
    }
    return this.authorizationAdmin.setRolePermissions(tenant, roleId, body.permissionKeys);
  }

  @Patch('members/:membershipId/status')
  @RequirePermissions('members:manage')
  updateMembershipStatus(
    @CurrentTenant() tenant: TenantContext,
    @Param('membershipId') membershipId: string,
    @Body() body: { status?: unknown },
  ) {
    if (
      typeof body?.status !== 'string' ||
      !['active', 'suspended', 'removed'].includes(body.status)
    ) {
      throw new BadRequestException('status must be one of: active, suspended, removed');
    }
    return this.authorizationAdmin.updateMembershipStatus(tenant, membershipId, body.status);
  }
}
