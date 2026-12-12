import { Response } from 'express';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedRequest } from './authenticated-request';
import { OidcAccessTokenVerifier } from './oidc-access-token-verifier';
import { AuthenticationMiddleware } from './authentication.middleware';

describe('AuthenticationMiddleware', () => {
  const verifyAccessToken = jest.fn();
  const findUnique = jest.fn();
  const status = jest.fn();
  const json = jest.fn();
  const next = jest.fn();

  let middleware: AuthenticationMiddleware;
  let response: Partial<Response>;

  beforeEach(() => {
    jest.clearAllMocks();
    middleware = new AuthenticationMiddleware(
      { user: { findUnique } } as unknown as PrismaService,
      { verifyAccessToken } as unknown as OidcAccessTokenVerifier,
    );
    response = {
      status: status.mockReturnThis(),
      json,
    };
  });

  it('leaves a request without a bearer token unauthenticated', async () => {
    const request = { headers: {} } as AuthenticatedRequest;
    await middleware.use(request, response as Response, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it('attaches only the internal user mapped from verified issuer and subject', async () => {
    verifyAccessToken.mockResolvedValue({
      issuer: 'https://identity.example.test/',
      subject: 'subject-123',
      audience: 'opsflow-api',
      email: 'untrusted-email@example.test',
    });
    findUnique.mockResolvedValue({ id: 'internal-user-id', status: 'active' });
    const request = {
      headers: { authorization: 'Bearer signed-token' },
    } as AuthenticatedRequest;

    await middleware.use(request, response as Response, next);

    expect(findUnique).toHaveBeenCalledWith({
      where: { authSubject: 'https://identity.example.test/|subject-123' },
      select: { id: true, status: true },
    });
    expect(request.user).toEqual({
      userId: 'internal-user-id',
      authSubject: 'https://identity.example.test/|subject-123',
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('does not attach a principal when the verified subject is not provisioned', async () => {
    verifyAccessToken.mockResolvedValue({
      issuer: 'https://identity.example.test/',
      subject: 'unknown-subject',
      audience: 'opsflow-api',
    });
    findUnique.mockResolvedValue(null);
    const request = {
      headers: { authorization: 'Bearer signed-token' },
    } as AuthenticatedRequest;

    await middleware.use(request, response as Response, next);

    expect(request.user).toBeUndefined();
    expect(status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects suspended internal users', async () => {
    verifyAccessToken.mockResolvedValue({
      issuer: 'https://identity.example.test/',
      subject: 'subject-123',
      audience: 'opsflow-api',
    });
    findUnique.mockResolvedValue({ id: 'internal-user-id', status: 'suspended' });
    const request = {
      headers: { authorization: 'Bearer signed-token' },
    } as AuthenticatedRequest;

    await middleware.use(request, response as Response, next);

    expect(request.user).toBeUndefined();
    expect(status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects malformed authorization headers', async () => {
    const request = {
      headers: { authorization: 'Basic abc' },
    } as AuthenticatedRequest;
    await middleware.use(request, response as Response, next);
    expect(status).toHaveBeenCalledWith(401);
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it('fails closed with 503 when identity verification is unavailable', async () => {
    verifyAccessToken.mockRejectedValue(new Error('JWKS unavailable'));
    const request = {
      headers: { authorization: 'Bearer signed-token' },
    } as AuthenticatedRequest;
    await middleware.use(request, response as Response, next);
    expect(status).toHaveBeenCalledWith(503);
    expect(request.user).toBeUndefined();
    expect(next).not.toHaveBeenCalled();
  });
});
