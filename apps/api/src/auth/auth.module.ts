import { Module } from '@nestjs/common';
import { AuthenticationMiddleware } from './authentication.middleware';
import { AuthorizationAdminService } from './authorization-admin.service';
import { OidcAccessTokenVerifier } from './oidc-access-token-verifier';
import { TenantAccessGuard } from './tenant-access.guard';

@Module({
  providers: [TenantAccessGuard, AuthorizationAdminService, OidcAccessTokenVerifier, AuthenticationMiddleware],
  exports: [TenantAccessGuard, AuthorizationAdminService],
})
export class AuthModule {}
