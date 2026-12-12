import {
  BadRequestException,
  Body,
  Controller,
  Param,
  Patch,
  Post,
  Put,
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
