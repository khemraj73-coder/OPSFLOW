import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TenantModule } from '../tenancy/tenant.module';
import { HealthController } from './health.controller';

@Module({
  imports: [DatabaseModule, AuthModule, TenantModule],
  controllers: [HealthController],
})
export class AppModule {}
