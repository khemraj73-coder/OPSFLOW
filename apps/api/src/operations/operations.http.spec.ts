import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response } from 'express';
import { AppModule } from '../modules/app.module';
import { PrismaService } from '../database/prisma.service';

describe('Operations HTTP authorization', () => {
  let app: INestApplication;

  const membershipFindFirst = jest.fn();
  const workItemCreate = jest.fn();
  const workItemFindMany = jest.fn();
  const workItemActivityCreate = jest.fn();
  const auditEventCreate = jest.fn();
  const handoverCreate = jest.fn();

  const prismaMock = {
    membership: { findFirst: membershipFindFirst },
    workItem: {
      create: workItemCreate,
      findMany: workItemFindMany,
      findFirst: jest.fn(),
    },
    workItemActivity: { create: workItemActivityCreate },
    auditEvent: { create: auditEventCreate },
    handover: { create: handoverCreate, findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(
      (request: Request, _response: Response, next: NextFunction): void => {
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
      },
    );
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
    workItemCreate.mockResolvedValue({
      id: 'task-a',
      organizationId: 'organization-a',
      reference: 'WI-12345678',
      title: 'Inspect equipment',
      status: 'open',
    });
    workItemFindMany.mockResolvedValue([]);
    workItemActivityCreate.mockResolvedValue({});
    auditEventCreate.mockResolvedValue({});
  });

  const postTask = async () =>
    fetch(
      `${await app.getUrl()}/api/v1/organizations/organization-a/tasks`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-principal': 'user-a',
        },
        body: JSON.stringify({ title: 'Inspect equipment' }),
      },
    );

  it('denies task creation before data mutation when tasks:manage is missing', async () => {
    const response = await postTask();
    expect(response.status).toBe(403);
    expect(workItemCreate).not.toHaveBeenCalled();
    expect(auditEventCreate).not.toHaveBeenCalled();
  });

  it('creates a task only after the explicit permission and tenant checks pass', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [
        {
          role: {
            permissions: [{ permission: { key: 'tasks:manage' } }],
          },
        },
      ],
    });

    const response = await postTask();

    expect(response.status).toBe(201);
    expect(workItemCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'organization-a',
          createdByMembershipId: 'membership-a',
          title: 'Inspect equipment',
        }),
      }),
    );
    expect(auditEventCreate).toHaveBeenCalled();
  });

  it('filters task lists by the server-resolved organization context', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [
        {
          role: {
            permissions: [{ permission: { key: 'tasks:read' } }],
          },
        },
      ],
    });

    const response = await fetch(
      `${await app.getUrl()}/api/v1/organizations/organization-a/tasks`,
      { headers: { 'x-test-principal': 'user-a' } },
    );

    expect(response.status).toBe(200);
    expect(workItemFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'organization-a' },
      }),
    );
  });
});
