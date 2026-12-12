import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response } from 'express';
import { AppModule } from '../modules/app.module';
import { PrismaService } from '../database/prisma.service';

describe('Incident, notification and dashboard HTTP authorization', () => {
  let app: INestApplication;

  const membershipFindFirst = jest.fn();
  const incidentCreate = jest.fn();
  const incidentFindMany = jest.fn();
  const notificationFindMany = jest.fn();
  const auditEventCreate = jest.fn();
  const count = jest.fn();

  const prismaMock = {
    membership: { findFirst: membershipFindFirst },
    incident: { create: incidentCreate, findMany: incidentFindMany, count },
    notification: { findMany: notificationFindMany, count },
    workItem: { count },
    handover: { count },
    correctiveAction: { count },
    auditEvent: { create: auditEventCreate },
    $transaction: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use((request: Request, _response: Response, next: NextFunction): void => {
      const testRequest = request as Request & {
        user?: { userId: string; authSubject: string };
      };
      if (request.header('x-test-principal') === 'user-a') {
        testRequest.user = {
          userId: 'user-a',
          authSubject: 'https://identity.example|subject-a',
        };
      }
      next();
    });
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prismaMock.$transaction.mockImplementation(
      (callback: (client: typeof prismaMock) => unknown) => callback(prismaMock),
    );
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [] } }],
    });
    incidentCreate.mockResolvedValue({
      id: 'incident-a',
      organizationId: 'organization-a',
      title: 'Equipment issue',
    });
    incidentFindMany.mockResolvedValue([]);
    notificationFindMany.mockResolvedValue([]);
    auditEventCreate.mockResolvedValue({});
    count.mockResolvedValue(0);
  });

  const headers = {
    'content-type': 'application/json',
    'x-test-principal': 'user-a',
  };

  it('denies incident creation before mutation when incidents:manage is missing', async () => {
    const response = await fetch(
      `${await app.getUrl()}/api/v1/organizations/organization-a/incidents`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: 'Equipment issue',
          category: 'equipment',
          severity: 'high',
        }),
      },
    );

    expect(response.status).toBe(403);
    expect(incidentCreate).not.toHaveBeenCalled();
  });

  it('creates an incident only after the tenant permission check succeeds', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [
        {
          role: {
            permissions: [{ permission: { key: 'incidents:manage' } }],
          },
        },
      ],
    });

    const response = await fetch(
      `${await app.getUrl()}/api/v1/organizations/organization-a/incidents`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: 'Equipment issue',
          category: 'equipment',
          severity: 'high',
        }),
      },
    );

    expect(response.status).toBe(201);
    expect(incidentCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'organization-a',
          reporterMembershipId: 'membership-a',
        }),
      }),
    );
    expect(auditEventCreate).toHaveBeenCalled();
  });

  it('returns notifications only for the current tenant membership', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [
        {
          role: {
            permissions: [{ permission: { key: 'notifications:read' } }],
          },
        },
      ],
    });

    const response = await fetch(
      `${await app.getUrl()}/api/v1/organizations/organization-a/notifications?unreadOnly=true`,
      { headers: { 'x-test-principal': 'user-a' } },
    );

    expect(response.status).toBe(200);
    expect(notificationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'organization-a',
          recipientMembershipId: 'membership-a',
          readAt: null,
        },
      }),
    );
  });

  it('protects the operations dashboard with dashboard:read', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [
        {
          role: {
            permissions: [{ permission: { key: 'dashboard:read' } }],
          },
        },
      ],
    });

    const response = await fetch(
      `${await app.getUrl()}/api/v1/organizations/organization-a/dashboard/operations`,
      { headers: { 'x-test-principal': 'user-a' } },
    );

    expect(response.status).toBe(200);
    expect(count).toHaveBeenCalled();
  });
});
