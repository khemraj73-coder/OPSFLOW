import { Module } from '@nestjs/common';
import { AuthorizationAdminService } from './authorization-admin.service';
import { OidcAccessTokenVerifier } from './oidc-access-token-verifier';
import { TenantAccessGuard } from './tenant-access.guard';

@Module({
  providers: [TenantAccessGuard, AuthorizationAdminService, OidcAccessTokenVerifier],
  exports: [TenantAccessGuard, AuthorizationAdminService, OidcAccessTokenVerifier],
})
export class AuthModule {}
