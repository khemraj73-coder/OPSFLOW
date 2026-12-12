import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TenantContext } from '../auth/auth.types';
import { CurrentTenant } from '../auth/current-context.decorators';
import { RequirePermissions } from '../auth/permissions.decorator';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { IncidentService } from './incident.service';

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException('Request body must be an object');
  }
  return value as JsonRecord;
}

function requiredString(body: JsonRecord, key: string, maxLength = 200): string {
  const value = body[key];
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw new BadRequestException(`${key} must be a non-empty string of at most ${maxLength} characters`);
  }
  return value.trim();
}

function optionalString(body: JsonRecord, key: string, maxLength = 200): string | undefined {
  const value = body[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new BadRequestException(`${key} must be a string of at most ${maxLength} characters`);
  }
  return value.trim();
}

function optionalDate(body: JsonRecord, key: string): Date | undefined {
  const value = body[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new BadRequestException(`${key} must be an ISO date string`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new BadRequestException(`${key} must be a valid date`);
  return date;
}

function parseSearch(value?: string): string | undefined {
  if (value === undefined) return undefined;
  const search = value.trim();
  if (search.length > 100) throw new BadRequestException('q must not exceed 100 characters');
  return search || undefined;
}

function parseOffset(value?: string): number {
  const offset = value === undefined ? 0 : Number(value);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10_000) {
    throw new BadRequestException('offset must be an integer between 0 and 10000');
  }
  return offset;
}

function positiveVersion(body: JsonRecord): number {
  const version = body.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new BadRequestException('version must be a positive integer');
  }
  return version;
}

@Controller('organizations/:organizationId')
@UseGuards(TenantAccessGuard)
export class IncidentController {
  constructor(private readonly incidents: IncidentService) {}

  @Post('incidents')
  @RequirePermissions('incidents:manage')
  createIncident(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const body = asRecord(rawBody);
    const severity = optionalString(body, 'severity', 24) ?? 'medium';
    if (!['low', 'medium', 'high', 'critical'].includes(severity)) {
      throw new BadRequestException('severity must be low, medium, high or critical');
    }
    return this.incidents.createIncident(tenant, {
      title: requiredString(body, 'title'),
      description: optionalString(body, 'description', 10_000),
      category: requiredString(body, 'category', 80),
      severity,
      siteId: optionalString(body, 'siteId', 64),
      departmentId: optionalString(body, 'departmentId', 64),
      occurredAt: optionalDate(body, 'occurredAt'),
    });
  }

  @Get('incidents')
  @RequirePermissions('incidents:read')
  listIncidents(
    @CurrentTenant() tenant: TenantContext,
    @Query('status') status?: string,
    @Query('severity') severity?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('q') query?: string,
  ) {
    const parsedLimit = limit === undefined ? 50 : Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new BadRequestException('limit must be an integer between 1 and 100');
    }
    return this.incidents.listIncidents(tenant, { status, severity, limit: parsedLimit, offset: parseOffset(offset), search: parseSearch(query) });
  }

  @Get('incidents/:incidentId')
  @RequirePermissions('incidents:read')
  getIncident(@CurrentTenant() tenant: TenantContext, @Param('incidentId') incidentId: string) {
    return this.incidents.getIncident(tenant, incidentId);
  }

  @Patch('incidents/:incidentId/status')
  @RequirePermissions('incidents:manage')
  updateIncidentStatus(
    @CurrentTenant() tenant: TenantContext,
    @Param('incidentId') incidentId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    return this.incidents.updateIncidentStatus(
      tenant,
      incidentId,
      requiredString(body, 'status', 32),
      positiveVersion(body),
    );
  }

  @Post('incidents/:incidentId/corrective-actions')
  @RequirePermissions('incidents:manage')
  createCorrectiveAction(
    @CurrentTenant() tenant: TenantContext,
    @Param('incidentId') incidentId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    return this.incidents.createCorrectiveAction(tenant, incidentId, {
      ownerMembershipId: requiredString(body, 'ownerMembershipId', 64),
      title: requiredString(body, 'title'),
      description: optionalString(body, 'description', 10_000),
      dueAt: optionalDate(body, 'dueAt'),
    });
  }

  @Get('corrective-actions/:actionId')
  @RequirePermissions('incidents:read')
  getCorrectiveAction(@CurrentTenant() tenant: TenantContext, @Param('actionId') actionId: string) {
    return this.incidents.getCorrectiveAction(tenant, actionId);
  }

  @Patch('corrective-actions/:actionId/status')
  @RequirePermissions('incidents:manage')
  updateCorrectiveActionStatus(
    @CurrentTenant() tenant: TenantContext,
    @Param('actionId') actionId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    return this.incidents.updateCorrectiveActionStatus(
      tenant,
      actionId,
      requiredString(body, 'status', 24),
      positiveVersion(body),
    );
  }

  @Get('notifications')
  @RequirePermissions('notifications:read')
  listNotifications(
    @CurrentTenant() tenant: TenantContext,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('q') query?: string,
  ) {
    if (unreadOnly !== undefined && unreadOnly !== 'true' && unreadOnly !== 'false') {
      throw new BadRequestException('unreadOnly must be true or false');
    }
    const parsedLimit = limit === undefined ? 50 : Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new BadRequestException('limit must be an integer between 1 and 100');
    }
    return this.incidents.listNotifications(tenant, {
      unreadOnly: unreadOnly === 'true',
      limit: parsedLimit,
      offset: parseOffset(offset),
      search: parseSearch(query),
    });
  }

  @Post('notifications/:notificationId/read')
  @RequirePermissions('notifications:read')
  markNotificationRead(
    @CurrentTenant() tenant: TenantContext,
    @Param('notificationId') notificationId: string,
  ) {
    return this.incidents.markNotificationRead(tenant, notificationId);
  }

  @Get('dashboard/operations')
  @RequirePermissions('dashboard:read')
  getDashboardSummary(@CurrentTenant() tenant: TenantContext) {
    return this.incidents.getDashboardSummary(tenant);
  }
}
