import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response } from 'express';
import { AppModule } from '../modules/app.module';
import { PrismaService } from '../database/prisma.service';

describe('Tenant directory HTTP authorization', () => {
  let app: INestApplication;

  const membershipFindFirst = jest.fn();
  const siteFindMany = jest.fn();
  const departmentFindMany = jest.fn();
  const locationFindMany = jest.fn();

  const prismaMock = {
    membership: { findFirst: membershipFindFirst },
    site: { findMany: siteFindMany },
    department: { findMany: departmentFindMany },
    location: { findMany: locationFindMany },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');

    // Test-only identity injection at the HTTP boundary. This middleware is
    // registered only in this test application and is never part of AppModule.
    app.use(
      (
        request: Request,
        _response: Response,
        next: NextFunction,
      ): void => {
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
    membershipFindFirst.mockResolvedValue(null);
    siteFindMany.mockResolvedValue([]);
    departmentFindMany.mockResolvedValue([]);
    locationFindMany.mockResolvedValue([]);
  });

  const getSites = async (
    organizationId = 'organization-a',
    authenticated = false,
  ) => {
    const headers: Record<string, string> = authenticated
      ? { 'x-test-principal': 'user-a' }
      : {};
    return fetch(
      `${await app.getUrl()}/api/v1/organizations/${organizationId}/sites`,
      { headers },
    );
  };

  it('rejects an HTTP request without an authenticated principal', async () => {
    const response = await getSites();

    expect(response.status).toBe(401);
    expect(membershipFindFirst).not.toHaveBeenCalled();
    expect(siteFindMany).not.toHaveBeenCalled();
  });

  it('rejects an authenticated user without active organization membership', async () => {
    const response = await getSites('organization-a', true);

    expect(response.status).toBe(403);
    expect(membershipFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'organization-a',
          userId: 'user-a',
          status: 'active',
          user: { is: { status: 'active' } },
        },
      }),
    );
    expect(siteFindMany).not.toHaveBeenCalled();
  });

  it('rejects an active member whose role lacks the route permission', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [] } }],
    });

    const response = await getSites('organization-a', true);

    expect(response.status).toBe(403);
    expect(siteFindMany).not.toHaveBeenCalled();
  });

  it('does not allow a membership in another organization to authorize this route', async () => {
    const response = await getSites('organization-b', true);

    expect(response.status).toBe(403);
    expect(membershipFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'organization-b',
          userId: 'user-a',
          status: 'active',
          user: { is: { status: 'active' } },
        },
      }),
    );
    expect(siteFindMany).not.toHaveBeenCalled();
  });

  it('returns tenant directory data only after membership and permission checks pass', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [
        {
          role: {
            permissions: [{ permission: { key: 'sites:read' } }],
          },
        },
      ],
    });
    siteFindMany.mockResolvedValue([
      { id: 'site-a', name: 'Main Site', code: 'MAIN', timezone: 'UTC', status: 'active' },
    ]);

    const response = await getSites('organization-a', true);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual([
      {
        id: 'site-a',
        name: 'Main Site',
        code: 'MAIN',
        timezone: 'UTC',
        status: 'active',
      },
    ]);
    expect(siteFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'organization-a' },
      }),
    );
  });
  const getDirectory = async (resource: string) => {
    return fetch(
      `${await app.getUrl()}/api/v1/organizations/organization-a/${resource}`,
      { headers: { 'x-test-principal': 'user-a' } },
    );
  };

  it.each([
    {
      resource: 'departments',
      permission: 'departments:read',
      findMany: departmentFindMany,
      row: { id: 'department-a', name: 'Cold Kitchen', code: 'CK', siteId: 'site-a' },
    },
    {
      resource: 'locations',
      permission: 'locations:read',
      findMany: locationFindMany,
      row: {
        id: 'location-a',
        name: 'Handover Chiller',
        code: 'HC03',
        siteId: 'site-a',
        departmentId: 'department-a',
      },
    },
  ])(
    'denies the $resource route when the membership lacks $permission',
    async ({ resource, findMany }) => {
      membershipFindFirst.mockResolvedValue({
        id: 'membership-a',
        roles: [{ role: { permissions: [] } }],
      });

      const response = await getDirectory(resource);

      expect(response.status).toBe(403);
      expect(findMany).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      resource: 'departments',
      permission: 'departments:read',
      findMany: departmentFindMany,
      row: { id: 'department-a', name: 'Cold Kitchen', code: 'CK', siteId: 'site-a' },
    },
    {
      resource: 'locations',
      permission: 'locations:read',
      findMany: locationFindMany,
      row: {
        id: 'location-a',
        name: 'Handover Chiller',
        code: 'HC03',
        siteId: 'site-a',
        departmentId: 'department-a',
      },
    },
  ])(
    'returns tenant-filtered $resource after its explicit permission check',
    async ({ resource, permission, findMany, row }) => {
      membershipFindFirst.mockResolvedValue({
        id: 'membership-a',
        roles: [
          {
            role: {
              permissions: [{ permission: { key: permission } }],
            },
          },
        ],
      });
      findMany.mockResolvedValue([row]);

      const response = await getDirectory(resource);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual([row]);
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organizationId: 'organization-a' },
        }),
      );
    },
  );

});
