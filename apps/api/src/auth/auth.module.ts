import { Module } from '@nestjs/common';
import { TenantAccessGuard } from './tenant-access.guard';

@Module({
  providers: [TenantAccessGuard],
  exports: [TenantAccessGuard],
})
export class AuthModule {}
