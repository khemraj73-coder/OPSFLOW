import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentTenant } from '../auth/current-context.decorators';
import { TenantContext } from '../auth/auth.types';
import { RequirePermissions } from '../auth/permissions.decorator';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { AuditService } from './audit.service';

function parseLimit(value?: string): number {
  const limit = value === undefined ? 50 : Number(value);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('limit must be an integer between 1 and 100');
  }
  return limit;
}

function parseOffset(value?: string): number {
  const offset = value === undefined ? 0 : Number(value);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10_000) {
    throw new BadRequestException('offset must be an integer between 0 and 10000');
  }
  return offset;
}

function parseFilter(value: string | undefined, name: string, maxLength: number): string | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw new BadRequestException(`${name} must not exceed ${maxLength} characters`);
  }
  return normalized || undefined;
}

@Controller('organizations/:organizationId')
@UseGuards(TenantAccessGuard)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('audit-events')
  @RequirePermissions('audit:read')
  listEvents(
    @CurrentTenant() tenant: TenantContext,
    @Query('action') action?: string,
    @Query('targetType') targetType?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.audit.listEvents(tenant, {
      action: parseFilter(action, 'action', 120),
      targetType: parseFilter(targetType, 'targetType', 80),
      limit: parseLimit(limit),
      offset: parseOffset(offset),
    });
  }
}
