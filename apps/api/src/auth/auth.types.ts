export interface AuthenticatedPrincipal {
  userId: string;
  authSubject: string;
}

export interface TenantContext {
  organizationId: string;
  membershipId: string;
  userId: string;
  permissionKeys: string[];
}
