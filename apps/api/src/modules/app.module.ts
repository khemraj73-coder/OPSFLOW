import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuthorizationAdminController } from '../auth/authorization-admin.controller';
import { DatabaseModule } from '../database/database.module';
import { TenantModule } from '../tenancy/tenant.module';
import { TenantDirectoryController } from '../tenancy/tenant-directory.controller';
import { HealthController } from './health.controller';

@Module({
  imports: [DatabaseModule, AuthModule, TenantModule],
  controllers: [HealthController, TenantDirectoryController, AuthorizationAdminController],
})
export class AppModule {}
