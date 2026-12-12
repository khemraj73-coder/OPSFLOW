/**
 * Provider-neutral contract for a future OIDC/OAuth identity integration.
 * Implementations must validate signature, issuer, audience, expiry and nonce
 * before returning claims. Never trust decoded-but-unverified token payloads.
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
