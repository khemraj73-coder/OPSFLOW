import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentTenant } from '../auth/current-context.decorators';
import { RequirePermissions } from '../auth/permissions.decorator';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { TenantContext } from '../auth/auth.types';
import { TenantDirectoryService } from './tenant-directory.service';

@Controller('organizations/:organizationId')
@UseGuards(TenantAccessGuard)
export class TenantDirectoryController {
  constructor(private readonly directory: TenantDirectoryService) {}

  @Get('sites')
  @RequirePermissions('sites:read')
  listSites(@CurrentTenant() tenant: TenantContext) {
    return this.directory.listSites(tenant);
  }

  @Get('departments')
  @RequirePermissions('departments:read')
  listDepartments(@CurrentTenant() tenant: TenantContext) {
    return this.directory.listDepartments(tenant);
  }

  @Get('locations')
  @RequirePermissions('locations:read')
  listLocations(@CurrentTenant() tenant: TenantContext) {
    return this.directory.listLocations(tenant);
  }
}
