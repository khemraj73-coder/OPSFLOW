import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response } from 'express';
import { AppModule } from '../modules/app.module';
import { PrismaService } from '../database/prisma.service';

describe('Audit history HTTP authorization', () => {
  let app: INestApplication;
  const membershipFindFirst = jest.fn();
  const auditFindMany = jest.fn();
  const prismaMock = {
    membership: { findFirst: membershipFindFirst },
    auditEvent: { findMany: auditFindMany },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use((request: Request, _response: Response, next: NextFunction): void => {
      const testRequest = request as Request & { user?: { userId: string; authSubject: string } };
      if (request.header('x-test-principal') === 'user-a') {
        testRequest.user = { userId: 'user-a', authSubject: 'https://identity.example|subject-a' };
      }
      next();
    });
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    membershipFindFirst.mockResolvedValue(null);
    auditFindMany.mockResolvedValue([]);
  });

  const getAudit = async (authenticated = true, query = '') => {
    const headers: Record<string, string> = authenticated ? { 'x-test-principal': 'user-a' } : {};
    return fetch(`${await app.getUrl()}/api/v1/organizations/organization-a/audit-events${query}`, { headers });
  };

  it('rejects unauthenticated requests before membership or audit lookup', async () => {
    const response = await getAudit(false);
    expect(response.status).toBe(401);
    expect(membershipFindFirst).not.toHaveBeenCalled();
    expect(auditFindMany).not.toHaveBeenCalled();
  });

  it('denies members without audit:read before reading audit data', async () => {
    membershipFindFirst.mockResolvedValue({ id: 'membership-a', roles: [{ role: { permissions: [] } }] });
    const response = await getAudit();
    expect(response.status).toBe(403);
    expect(auditFindMany).not.toHaveBeenCalled();
  });

  it('returns only current-organization events after explicit permission checks', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'audit:read' } }] } }],
    });
    auditFindMany.mockResolvedValue([{
      id: 'event-a',
      actorUserId: 'user-a',
      action: 'handover.submitted',
      targetType: 'handover',
      targetId: 'handover-a',
      metadata: { itemCount: 2 },
      createdAt: '2026-12-12T00:00:00.000Z',
    }]);

    const response = await getAudit(true, '?action=handover.submitted&targetType=handover&limit=25&offset=50');
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toHaveLength(1);
    expect(auditFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { organizationId: 'organization-a', action: 'handover.submitted', targetType: 'handover' },
      take: 25,
      skip: 50,
    }));
  });

  it('rejects invalid pagination before querying audit events', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'audit:read' } }] } }],
    });
    const response = await getAudit(true, '?limit=1000');
    expect(response.status).toBe(400);
    expect(auditFindMany).not.toHaveBeenCalled();
  });
});
