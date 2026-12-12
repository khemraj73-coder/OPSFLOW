import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TenantModule } from '../tenancy/tenant.module';
import { TenantDirectoryController } from '../tenancy/tenant-directory.controller';
import { HealthController } from './health.controller';

@Module({
  imports: [DatabaseModule, AuthModule, TenantModule],
  controllers: [HealthController, TenantDirectoryController],
})
export class AppModule {}
