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

  @Get('audit-events')
  @RequirePermissions('audit:read')
  listAuditEvents(
    @CurrentTenant() tenant: TenantContext,
    @Query('action') action?: string,
    @Query('targetType') targetType?: string,
    @Query('targetId') targetId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const parsedLimit = limit === undefined ? 50 : Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new BadRequestException('limit must be an integer between 1 and 100');
    }
    const parsedOffset = offset === undefined ? 0 : Number(offset);
    if (!Number.isSafeInteger(parsedOffset) || parsedOffset < 0 || parsedOffset > 10_000) {
      throw new BadRequestException('offset must be an integer between 0 and 10000');
    }
    const filters = {
      action: this.parseAuditFilter(action, 'action', 120),
      targetType: this.parseAuditFilter(targetType, 'targetType', 80),
      targetId: this.parseAuditFilter(targetId, 'targetId', 120),
      limit: parsedLimit,
      offset: parsedOffset,
    };
    return this.authorizationAdmin.listAuditEvents(tenant, filters);
  }

  private parseAuditFilter(value: string | undefined, name: string, maxLength: number): string | undefined {
    if (value === undefined) return undefined;
    const normalized = value.trim();
    if (normalized.length > maxLength) {
      throw new BadRequestException(`${name} must not exceed ${maxLength} characters`);
    }
    return normalized || undefined;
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
