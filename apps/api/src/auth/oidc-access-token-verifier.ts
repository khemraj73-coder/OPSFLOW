import {
  createPublicKey,
  KeyObject,
  verify as verifySignature,
} from 'node:crypto';
import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { VerifiedIdentityClaims, IdentityProviderAdapter } from './identity-provider.adapter';

interface OidcJwk {
  kty: string;
  kid: string;
  n?: string;
  e?: string;
  use?: string;
  alg?: string;
  key_ops?: string[];
}

interface JwksDocument {
  keys: OidcJwk[];
}

const MAX_JWKS_RESPONSE_BYTES = 256 * 1024;

interface JwtHeader {
  alg?: string;
  typ?: string;
  kid?: string;
  crit?: unknown;
  jku?: unknown;
  x5u?: unknown;
  jwk?: unknown;
}

interface JwtPayload {
  iss?: unknown;
  sub?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  iat?: unknown;
  email?: unknown;
  name?: unknown;
}

@Injectable()
export class OidcAccessTokenVerifier implements IdentityProviderAdapter {
  private cachedJwks?: JwksDocument;
  private jwksExpiresAt = 0;
  private jwksRequest?: Promise<JwksDocument>;

  async verifyAccessToken(token: string): Promise<VerifiedIdentityClaims> {
    if (token.length > 16_384) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    const segments = token.split('.');
    if (segments.length !== 3 || segments.some((segment) => !/^[A-Za-z0-9_-]+$/.test(segment))) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }
    const [headerSegment, payloadSegment, signatureSegment] = segments;
    if (!headerSegment || !payloadSegment || !signatureSegment) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    const header = this.decodeJson<JwtHeader>(headerSegment);
    const payload = this.decodeJson<JwtPayload>(payloadSegment);
    if (
      header.alg !== 'RS256' ||
      header.typ !== 'at+jwt' ||
      typeof header.kid !== 'string' ||
      header.kid.length === 0 ||
      header.crit !== undefined ||
      header.jku !== undefined ||
      header.x5u !== undefined ||
      header.jwk !== undefined
    ) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    const config = this.getConfig();
    if (payload.iss !== config.issuer) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }
    const audienceMatches =
      payload.aud === config.audience ||
      (Array.isArray(payload.aud) && payload.aud.includes(config.audience));
    if (!audienceMatches) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    const now = Math.floor(Date.now() / 1000);
    const skew = 30;
    if (
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= now - skew ||
      (payload.nbf !== undefined &&
        (typeof payload.nbf !== 'number' || !Number.isFinite(payload.nbf) || payload.nbf > now + skew)) ||
      (payload.iat !== undefined &&
        (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > now + skew)) ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      payload.sub.length > 200
    ) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    let jwks = await this.loadJwks();
    let jwk = jwks.keys.find((key) => key.kid === header.kid);
    if (!jwk) {
      jwks = await this.loadJwks(true);
      jwk = jwks.keys.find((key) => key.kid === header.kid);
    }
    if (
      !jwk ||
      jwk.kty !== 'RSA' ||
      (jwk.use !== undefined && jwk.use !== 'sig') ||
      (jwk.alg !== undefined && jwk.alg !== 'RS256') ||
      (jwk.key_ops !== undefined && !jwk.key_ops.includes('verify'))
    ) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    let publicKey: KeyObject;
    try {
      publicKey = createPublicKey({
        key: jwk as unknown as import('node:crypto').JsonWebKey,
        format: 'jwk',
      });
    } catch {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    if (
      publicKey.asymmetricKeyType !== 'rsa' ||
      (publicKey.asymmetricKeyDetails?.modulusLength ?? 0) < 2048
    ) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    const signingInput = Buffer.from(`${headerSegment}.${payloadSegment}`);
    const signature = Buffer.from(signatureSegment, 'base64url');
    let signatureIsValid = false;
    try {
      signatureIsValid = verifySignature('RSA-SHA256', signingInput, publicKey, signature);
    } catch {
      throw new UnauthorizedException('Invalid authentication credentials');
    }
    if (!signatureIsValid) {
      throw new UnauthorizedException('Invalid authentication credentials');
    }

    return {
      issuer: config.issuer,
      subject: payload.sub,
      audience: payload.aud as string | string[],
      ...(typeof payload.email === 'string' ? { email: payload.email } : {}),
      ...(typeof payload.name === 'string' ? { displayName: payload.name } : {}),
    };
  }

  private getConfig(): { issuer: string; audience: string; jwksUrl: URL } {
    const issuer = process.env.OIDC_ISSUER?.trim();
    const audience = process.env.OIDC_AUDIENCE?.trim();
    const jwksValue = process.env.OIDC_JWKS_URL?.trim();
    if (!issuer || !audience || !jwksValue) {
      throw new ServiceUnavailableException('OIDC authentication is not configured');
    }

    let jwksUrl: URL;
    try {
      jwksUrl = new URL(jwksValue);
    } catch {
      throw new ServiceUnavailableException('OIDC authentication is not configured');
    }
    let issuerUrl: URL;
    try {
      issuerUrl = new URL(issuer);
    } catch {
      throw new ServiceUnavailableException('OIDC issuer configuration is invalid');
    }
    if (jwksUrl.protocol !== 'https:' || issuerUrl.protocol !== 'https:') {
      throw new ServiceUnavailableException('OIDC issuer and JWKS endpoints must use HTTPS');
    }
    return { issuer, audience, jwksUrl };
  }

  private async loadJwks(forceRefresh = false): Promise<JwksDocument> {
    if (!forceRefresh && this.cachedJwks && Date.now() < this.jwksExpiresAt) {
      return this.cachedJwks;
    }
    if (this.jwksRequest) {
      return this.jwksRequest;
    }

    const { jwksUrl } = this.getConfig();
    this.jwksRequest = (async () => {
      try {
        const response = await fetch(jwksUrl, {
          signal: AbortSignal.timeout(3_000),
          redirect: 'error',
        });
        if (!response.ok) {
          throw new Error('JWKS endpoint returned an unsuccessful response');
        }
        const declaredLength = Number(response.headers.get('content-length'));
        if (Number.isFinite(declaredLength) && declaredLength > MAX_JWKS_RESPONSE_BYTES) {
          throw new Error('JWKS response exceeds the configured size limit');
        }
        const responseBody = await response.arrayBuffer();
        if (responseBody.byteLength > MAX_JWKS_RESPONSE_BYTES) {
          throw new Error('JWKS response exceeds the configured size limit');
        }
        const document = JSON.parse(Buffer.from(responseBody).toString('utf8')) as JwksDocument;
        if (
          !document ||
          !Array.isArray(document.keys) ||
          document.keys.length === 0 ||
          document.keys.length > 100 ||
          document.keys.some(
            (key) =>
              typeof key.kid !== 'string' ||
              key.kid.length === 0 ||
              key.kid.length > 128 ||
              key.kty !== 'RSA' ||
              typeof key.n !== 'string' ||
              typeof key.e !== 'string',
          ) ||
          new Set(document.keys.map((key) => key.kid)).size !== document.keys.length
        ) {
          throw new Error('JWKS document is invalid');
        }
        this.cachedJwks = document;
        this.jwksExpiresAt = Date.now() + 5 * 60 * 1000;
        return document;
      } catch {
        throw new ServiceUnavailableException('Identity verification is temporarily unavailable');
      } finally {
        this.jwksRequest = undefined;
      }
    })();
    return this.jwksRequest;
  }

  private decodeJson<T>(segment: string): T {
    try {
      return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
    } catch {
      throw new UnauthorizedException('Invalid authentication credentials');
    }
  }
}
