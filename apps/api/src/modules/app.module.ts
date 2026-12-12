import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuthenticationMiddleware } from '../auth/authentication.middleware';
import { AuthorizationAdminController } from '../auth/authorization-admin.controller';
import { DatabaseModule } from '../database/database.module';
import { TenantModule } from '../tenancy/tenant.module';
import { OperationsModule } from '../operations/operations.module';
import { IncidentModule } from '../incidents/incident.module';
import { TenantDirectoryController } from '../tenancy/tenant-directory.controller';
import { HealthController } from './health.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [DatabaseModule, AuthModule, TenantModule, OperationsModule, IncidentModule, AuditModule],
  controllers: [HealthController, TenantDirectoryController, AuthorizationAdminController],
  providers: [AuthenticationMiddleware],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(AuthenticationMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
