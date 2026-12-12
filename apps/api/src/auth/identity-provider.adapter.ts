/**
 * Provider-neutral contract for a future OIDC/OAuth identity integration.
 * Implementations must validate signature, algorithm, issuer, audience, expiry,
 * not-before and token type for the configured access-token profile. OIDC
 * ID-token nonce/state/PKCE checks belong to the authentication transaction.
 * Never trust decoded-but-unverified token payloads.
 */
export interface VerifiedIdentityClaims {
  subject: string;
  issuer: string;
  audience: string | string[];
  email?: string;
  displayName?: string;
}

export interface IdentityProviderAdapter {
  verifyAccessToken(token: string): Promise<VerifiedIdentityClaims>;
}
