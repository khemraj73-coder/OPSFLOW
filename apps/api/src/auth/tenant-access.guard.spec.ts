import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedRequest } from './authenticated-request';
import { TenantAccessGuard } from './tenant-access.guard';

describe('TenantAccessGuard', () => {
  const findFirst = jest.fn();
  const prisma = {
    membership: { findFirst },
  } as unknown as PrismaService;
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new TenantAccessGuard(prisma, reflector);

  const createContext = (request: Partial<AuthenticatedRequest>) => {
    const handler = () => undefined;
    class TestController {}
    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => handler,
      getClass: () => TestController,
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride = jest.fn().mockReturnValue([]);
  });

  it('rejects requests without an authenticated principal', async () => {
    await expect(
      guard.canActivate(createContext({ params: { organizationId: 'org-a' } } as Partial<AuthenticatedRequest>)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('requires an organization path parameter', async () => {
    await expect(
      guard.canActivate(
        createContext({
          user: { userId: 'user-a', authSubject: 'issuer|subject-a' },
          params: {},
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects users without an active membership', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      guard.canActivate(
        createContext({
          user: { userId: 'user-a', authSubject: 'issuer|subject-a' },
          params: { organizationId: 'org-a' },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a suspended user even when the organization membership is active', async () => {
    // The active-user relation predicate must be part of the database query;
    // a suspended user therefore cannot produce an authorized membership.
    findFirst.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        createContext({
          user: { userId: 'user-a', authSubject: 'issuer|subject-a' },
          params: { organizationId: 'org-a' },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user: { is: { status: 'active' } },
        }),
      }),
    );
  });

  it('allows an active member with every required permission and attaches tenant context', async () => {
    findFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [
        {
          role: {
            permissions: [
              { permission: { key: 'tasks:read' } },
              { permission: { key: 'handover:read' } },
            ],
          },
        },
      ],
    });
    reflector.getAllAndOverride = jest.fn().mockReturnValue(['tasks:read']);

    const request: Partial<AuthenticatedRequest> = {
      user: { userId: 'user-a', authSubject: 'issuer|subject-a' },
      params: { organizationId: 'org-a' },
    };

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(request.tenantContext).toEqual({
      organizationId: 'org-a',
      membershipId: 'membership-a',
      userId: 'user-a',
      permissionKeys: ['tasks:read', 'handover:read'],
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'org-a',
          userId: 'user-a',
          status: 'active',
          user: { is: { status: 'active' } },
        },
      }),
    );
  });

  it('denies access when the route has no permission policy', async () => {
    findFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [] } }],
    });

    await expect(
      guard.canActivate(
        createContext({
          user: { userId: 'user-a', authSubject: 'issuer|subject-a' },
          params: { organizationId: 'org-a' },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies access when a required permission is missing', async () => {
    findFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [] } }],
    });
    reflector.getAllAndOverride = jest.fn().mockReturnValue(['incidents:close']);

    await expect(
      guard.canActivate(
        createContext({
          user: { userId: 'user-a', authSubject: 'issuer|subject-a' },
          params: { organizationId: 'org-a' },
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
