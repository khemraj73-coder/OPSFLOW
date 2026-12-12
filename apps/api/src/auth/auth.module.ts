import { Module } from '@nestjs/common';
import { AuthorizationAdminService } from './authorization-admin.service';
import { TenantAccessGuard } from './tenant-access.guard';

@Module({
  providers: [TenantAccessGuard, AuthorizationAdminService],
  exports: [TenantAccessGuard, AuthorizationAdminService],
})
export class AuthModule {}
