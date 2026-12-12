import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TenantContext } from '../auth/auth.types';

/**
 * Tenant-owned directory reads always require a server-resolved TenantContext.
 * Do not add overloads that accept a caller-provided organization ID.
 */
@Injectable()
export class TenantDirectoryService {
  constructor(private readonly prisma: PrismaService) {}

  listSites(tenant: TenantContext) {
    return this.prisma.site.findMany({
      where: { organizationId: tenant.organizationId },
      select: {
        id: true,
        name: true,
        code: true,
        timezone: true,
        status: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  listDepartments(tenant: TenantContext) {
    return this.prisma.department.findMany({
      where: { organizationId: tenant.organizationId },
      select: {
        id: true,
        name: true,
        code: true,
        siteId: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  listLocations(tenant: TenantContext) {
    return this.prisma.location.findMany({
      where: { organizationId: tenant.organizationId },
      select: {
        id: true,
        name: true,
        code: true,
        siteId: true,
        departmentId: true,
      },
      orderBy: { name: 'asc' },
    });
  }
}
