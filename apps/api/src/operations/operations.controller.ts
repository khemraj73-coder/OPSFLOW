import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentTenant } from '../auth/current-context.decorators';
import { TenantContext } from '../auth/auth.types';
import { RequirePermissions } from '../auth/permissions.decorator';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { OperationsService } from './operations.service';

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

function optionalDate(body: JsonRecord, key: string): Date | undefined {
  const value = body[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new BadRequestException(`${key} must be an ISO date string`);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new BadRequestException(`${key} must be a valid date`);
  return parsed;
}

@Controller('organizations/:organizationId')
@UseGuards(TenantAccessGuard)
export class OperationsController {
  constructor(private readonly operations: OperationsService) {}

  @Post('tasks')
  @RequirePermissions('tasks:manage')
  createWorkItem(
    @CurrentTenant() tenant: TenantContext,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    const priority = optionalString(body, 'priority', 24) ?? 'normal';
    if (!['low', 'normal', 'high', 'urgent'].includes(priority)) {
      throw new BadRequestException('priority must be low, normal, high or urgent');
    }
    return this.operations.createWorkItem(tenant, {
      title: requiredString(body, 'title'),
      description: optionalString(body, 'description', 10_000),
      category: optionalString(body, 'category', 80),
      priority,
      dueAt: optionalDate(body, 'dueAt'),
      assignedToMembershipId: optionalString(body, 'assignedToMembershipId', 64),
    });
  }

  @Get('tasks')
  @RequirePermissions('tasks:read')
  listWorkItems(
    @CurrentTenant() tenant: TenantContext,
    @Query('status') status?: string,
    @Query('assignedToMembershipId') assignedToMembershipId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('q') query?: string,
  ) {
    const parsedLimit = limit === undefined ? 50 : Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new BadRequestException('limit must be an integer between 1 and 100');
    }
    return this.operations.listWorkItems(tenant, {
      status,
      assignedToMembershipId,
      limit: parsedLimit,
      offset: parseOffset(offset),
      search: parseSearch(query),
    });
  }



  @Get('tasks/:workItemId')
  @RequirePermissions('tasks:read')
  getWorkItem(
    @CurrentTenant() tenant: TenantContext,
    @Param('workItemId') workItemId: string,
  ) {
    return this.operations.getWorkItem(tenant, workItemId);
  }

  @Post('tasks/:workItemId/assign')
  @RequirePermissions('tasks:manage')
  assignWorkItem(
    @CurrentTenant() tenant: TenantContext,
    @Param('workItemId') workItemId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    const version = body.version;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
      throw new BadRequestException('version must be a positive integer');
    }
    return this.operations.assignWorkItem(
      tenant,
      workItemId,
      requiredString(body, 'assignedToMembershipId', 64),
      version,
    );
  }

  @Post('tasks/:workItemId/transitions')
  @RequirePermissions('tasks:manage')
  transitionWorkItem(
    @CurrentTenant() tenant: TenantContext,
    @Param('workItemId') workItemId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    const status = requiredString(body, 'status', 32);
    const version = body.version;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
      throw new BadRequestException('version must be a positive integer');
    }
    return this.operations.transitionWorkItem(
      tenant,
      workItemId,
      status,
      version,
      optionalString(body, 'reason', 2_000),
    );
  }

  @Post('tasks/:workItemId/comments')
  @RequirePermissions('tasks:manage')
  addWorkItemComment(
    @CurrentTenant() tenant: TenantContext,
    @Param('workItemId') workItemId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    return this.operations.addWorkItemComment(
      tenant,
      workItemId,
      requiredString(body, 'body', 10_000),
    );
  }

  @Post('handovers')
  @RequirePermissions('handover:manage')
  createHandover(
    @CurrentTenant() tenant: TenantContext,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    return this.operations.createHandover(tenant, {
      title: requiredString(body, 'title'),
      summary: optionalString(body, 'summary', 10_000),
      incomingMembershipId: requiredString(body, 'incomingMembershipId', 64),
    });
  }

  @Get('handovers')
  @RequirePermissions('handover:read')
  listHandovers(
    @CurrentTenant() tenant: TenantContext,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('q') query?: string,
  ) {
    const parsedLimit = limit === undefined ? 100 : Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new BadRequestException('limit must be an integer between 1 and 100');
    }
    return this.operations.listHandovers(tenant, status, parsedLimit, parseOffset(offset), parseSearch(query));
  }


  @Get('handovers/:handoverId')
  @RequirePermissions('handover:read')
  getHandover(
    @CurrentTenant() tenant: TenantContext,
    @Param('handoverId') handoverId: string,
  ) {
    return this.operations.getHandover(tenant, handoverId);
  }

  @Post('handovers/:handoverId/amendments')
  @RequirePermissions('handover:manage')
  createHandoverAmendment(
    @CurrentTenant() tenant: TenantContext,
    @Param('handoverId') handoverId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    return this.operations.createHandoverAmendment(
      tenant,
      handoverId,
      requiredString(body, 'reason', 2_000),
    );
  }

  @Post('handovers/:handoverId/items')
  @RequirePermissions('handover:manage')
  addHandoverItem(
    @CurrentTenant() tenant: TenantContext,
    @Param('handoverId') handoverId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    return this.operations.addHandoverItem(tenant, handoverId, {
      workItemId: requiredString(body, 'workItemId', 64),
      ownerMembershipId: requiredString(body, 'ownerMembershipId', 64),
      exceptionDescription: optionalString(body, 'exceptionDescription', 10_000),
    });
  }

  @Post('handovers/:handoverId/submit')
  @RequirePermissions('handover:manage')
  submitHandover(
    @CurrentTenant() tenant: TenantContext,
    @Param('handoverId') handoverId: string,
  ) {
    return this.operations.submitHandover(tenant, handoverId);
  }

  @Post('handovers/:handoverId/acknowledge')
  @RequirePermissions('handover:manage')
  acknowledgeHandover(
    @CurrentTenant() tenant: TenantContext,
    @Param('handoverId') handoverId: string,
    @Body() rawBody: unknown,
  ) {
    const body = asRecord(rawBody);
    if (!Array.isArray(body.items)) {
      throw new BadRequestException('items must be an array of per-item acknowledgements');
    }
    const acknowledgements = body.items.map((value) => {
      const item = asRecord(value);
      const status = requiredString(item, 'status', 24);
      return {
        itemId: requiredString(item, 'itemId', 64),
        status,
        note: optionalString(item, 'note', 2_000),
      };
    });
    return this.operations.acknowledgeHandover(tenant, handoverId, acknowledgements);
  }
}
