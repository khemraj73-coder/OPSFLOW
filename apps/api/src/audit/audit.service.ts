import { Injectable } from '@nestjs/common';
import { TenantContext } from '../auth/auth.types';
import { PrismaService } from '../database/prisma.service';

export interface AuditEventFilters {
  action?: string;
  targetType?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  listEvents(tenant: TenantContext, filters: AuditEventFilters = {}) {
    return this.prisma.auditEvent.findMany({
      where: {
        organizationId: tenant.organizationId,
        ...(filters.action ? { action: filters.action } : {}),
        ...(filters.targetType ? { targetType: filters.targetType } : {}),
      },
      select: {
        id: true,
        actorUserId: true,
        action: true,
        targetType: true,
        targetId: true,
        metadata: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(filters.limit ?? 50, 1), 100),
      skip: Math.min(Math.max(filters.offset ?? 0, 0), 10_000),
    });
  }
}
