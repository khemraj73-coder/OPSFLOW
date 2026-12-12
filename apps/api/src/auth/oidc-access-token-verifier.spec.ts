import {
  generateKeyPairSync,
  JsonWebKey,
  sign,
} from 'node:crypto';
import { OidcAccessTokenVerifier } from './oidc-access-token-verifier';

describe('OidcAccessTokenVerifier', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const jwk = publicKey.export({ format: 'jwk' }) as JsonWebKey & {
    kid: string;
    use: string;
    alg: string;
  };
  jwk.kid = 'test-key';
  jwk.use = 'sig';
  jwk.alg = 'RS256';

  const issuer = 'https://identity.example.test/';
  const audience = 'opsflow-api';
  let verifier: OidcAccessTokenVerifier;
  let fetchSpy: jest.SpyInstance;

  const makeToken = (
    overrides: Record<string, unknown> = {},
    algorithm = 'RS256',
    keyId = 'test-key',
  ): string => {
    const encode = (value: unknown): string =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const header = encode({ alg: algorithm, typ: 'at+jwt', kid: keyId });
    const payload = encode({
      iss: issuer,
      sub: 'subject-123',
      aud: audience,
      exp: Math.floor(Date.now() / 1000) + 300,
      ...overrides,
    });
    const input = `${header}.${payload}`;
    const signature = sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
    return `${input}.${signature}`;
  };

  beforeEach(() => {
    process.env.OIDC_ISSUER = issuer;
    process.env.OIDC_AUDIENCE = audience;
    process.env.OIDC_JWKS_URL = 'https://identity.example.test/.well-known/jwks.json';
    verifier = new OidcAccessTokenVerifier();
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    delete process.env.OIDC_ISSUER;
    delete process.env.OIDC_AUDIENCE;
    delete process.env.OIDC_JWKS_URL;
  });

  it('accepts a valid RS256 access token and returns verified identity claims', async () => {
    await expect(verifier.verifyAccessToken(makeToken())).resolves.toEqual({
      issuer,
      subject: 'subject-123',
      audience,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects an unsupported signing algorithm', async () => {
    await expect(verifier.verifyAccessToken(makeToken({}, 'none'))).rejects.toThrow();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects a wrong issuer', async () => {
    await expect(
      verifier.verifyAccessToken(makeToken({ iss: 'https://attacker.example/' })),
    ).rejects.toThrow();
  });

  it('rejects a wrong audience', async () => {
    await expect(
      verifier.verifyAccessToken(makeToken({ aud: 'another-api' })),
    ).rejects.toThrow();
  });

  it('rejects an expired token', async () => {
    await expect(
      verifier.verifyAccessToken(makeToken({ exp: Math.floor(Date.now() / 1000) - 120 })),
    ).rejects.toThrow();
  });

  it('rejects a token with a not-yet-valid time', async () => {
    await expect(
      verifier.verifyAccessToken(makeToken({ nbf: Math.floor(Date.now() / 1000) + 120 })),
    ).rejects.toThrow();
  });

  it('rejects a token with the wrong token type', async () => {
    const token = makeToken();
    const parts = token.split('.');
    const header = Buffer.from(
      JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-key' }),
    ).toString('base64url');
    const input = `${header}.${parts[1]}`;
    const signature = sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
    await expect(verifier.verifyAccessToken(`${input}.${signature}`)).rejects.toThrow();
  });

  it('fails closed when the JWKS response exceeds the size limit', async () => {
    const oversizedBody = JSON.stringify({ keys: [jwk], padding: 'x'.repeat(256 * 1024) });
    fetchSpy.mockResolvedValueOnce(new Response(oversizedBody, { status: 200 }));
    await expect(verifier.verifyAccessToken(makeToken())).rejects.toThrow();
  });

  it('fails closed when the JWKS endpoint is unavailable', async () => {
    fetchSpy.mockRejectedValueOnce(new Error('network unavailable'));
    await expect(verifier.verifyAccessToken(makeToken())).rejects.toThrow();
  });

  it('rejects non-HTTPS JWKS endpoints', async () => {
    process.env.OIDC_JWKS_URL = 'http://identity.example.test/jwks';
    await expect(verifier.verifyAccessToken(makeToken())).rejects.toThrow();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects a token with an invalid signature', async () => {
    const [headerSegment, payloadSegment, signatureSegment] = makeToken().split('.');
    if (!headerSegment || !payloadSegment || !signatureSegment) {
      throw new Error('Test token was malformed');
    }
    const alteredSignature = `${signatureSegment[0] === 'A' ? 'B' : 'A'}${signatureSegment.slice(1)}`;
    await expect(
      verifier.verifyAccessToken(`${headerSegment}.${payloadSegment}.${alteredSignature}`),
    ).rejects.toThrow();
  });

  it('refreshes JWKS once when a token references a rotated key id', async () => {
    const rotatedJwk = { ...jwk, kid: 'rotated-key' };
    fetchSpy
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ keys: [jwk] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ keys: [rotatedJwk] }), { status: 200 }),
      );

    await expect(
      verifier.verifyAccessToken(makeToken({}, 'RS256', 'rotated-key')),
    ).resolves.toMatchObject({ issuer, subject: 'subject-123' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

});
