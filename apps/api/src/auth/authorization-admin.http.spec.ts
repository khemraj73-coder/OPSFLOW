import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response } from 'express';
import { AuthorizationAdminService } from './authorization-admin.service';
import { PrismaService } from '../database/prisma.service';
import { AppModule } from '../modules/app.module';

describe('Authorization admin HTTP authorization', () => {
  let app: INestApplication;
  const membershipFindFirst = jest.fn();
  const admin = {
    listMembers: jest.fn().mockResolvedValue([{ id: 'member-a', status: 'active' }]),
    listRoles: jest.fn().mockResolvedValue([{ id: 'role-a', name: 'Supervisor' }]),
    listPermissionCatalog: jest.fn().mockReturnValue([{ key: 'tasks:read' }]),
    createRole: jest.fn().mockResolvedValue({ id: 'role-new', name: 'Shift Lead' }),
    assignRoleToMembership: jest.fn().mockResolvedValue({ assigned: true }),
    setRolePermissions: jest.fn().mockResolvedValue({ permissionKeys: ['tasks:read'] }),
    updateMembershipStatus: jest.fn().mockResolvedValue({ status: 'suspended' }),
  };
  const prismaMock = {
    membership: { findFirst: membershipFindFirst },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(AuthorizationAdminService)
      .useValue(admin)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use((_request: Request, _response: Response, next: NextFunction): void => {
      const request = _request as Request & {
        user?: { userId: string; authSubject: string };
      };
      request.user = { userId: 'user-a', authSubject: 'issuer|subject-a' };
      next();
    });
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [] } }],
    });
  });

  const request = async (path: string, method: string, body?: unknown) =>
    fetch(`${await app.getUrl()}/api/v1/organizations/org-a/${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  it('denies member and role directory reads without explicit read permissions', async () => {
    const members = await request('members', 'GET');
    const roles = await request('roles', 'GET');
    const permissions = await request('permissions', 'GET');
    expect(members.status).toBe(403);
    expect(roles.status).toBe(403);
    expect(permissions.status).toBe(403);
    expect(admin.listMembers).not.toHaveBeenCalled();
    expect(admin.listRoles).not.toHaveBeenCalled();
    expect(admin.listPermissionCatalog).not.toHaveBeenCalled();
  });

  it('allows member and role reads only with their explicit permissions', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'members:read' } }] } }],
    });
    const members = await request('members?status=active&limit=25&offset=50', 'GET');
    expect(members.status).toBe(200);
    expect(admin.listMembers).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-a', membershipId: 'membership-a' }),
      { status: 'active', limit: 25, offset: 50 },
    );

    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'roles:read' } }] } }],
    });
    const roles = await request('roles?limit=20&offset=10', 'GET');
    const permissions = await request('permissions', 'GET');
    expect(roles.status).toBe(200);
    expect(permissions.status).toBe(200);
    expect(admin.listRoles).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-a' }),
      { limit: 20, offset: 10 },
    );
    expect(admin.listPermissionCatalog).toHaveBeenCalledTimes(1);
  });

  it('denies member and role directory reads without their explicit read permissions', async () => {
    const members = await request('members', 'GET');
    const roles = await request('roles', 'GET');
    const permissions = await request('permissions', 'GET');
    expect(members.status).toBe(403);
    expect(roles.status).toBe(403);
    expect(permissions.status).toBe(403);
    expect(admin.listMembers).not.toHaveBeenCalled();
    expect(admin.listRoles).not.toHaveBeenCalled();
    expect(admin.listPermissionCatalog).not.toHaveBeenCalled();
  });

  it('allows tenant member, role and permission reads only with read permissions', async () => {
    membershipFindFirst.mockResolvedValue({ id: 'membership-a', roles: [{ role: { permissions: [{ permission: { key: 'members:read' } }, { permission: { key: 'roles:read' } }] } }] });
    const members = await request('members?status=active&limit=10&offset=2', 'GET');
    const roles = await request('roles?limit=5&offset=1', 'GET');
    const permissions = await request('permissions', 'GET');
    expect(members.status).toBe(200);
    expect(roles.status).toBe(200);
    expect(permissions.status).toBe(200);
    expect(admin.listMembers).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'org-a' }), { status: 'active', limit: 10, offset: 2 });
    expect(admin.listRoles).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'org-a' }), { limit: 5, offset: 1 });
    expect(admin.listPermissionCatalog).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid directory list filters before invoking the service', async () => {
    membershipFindFirst.mockResolvedValue({ id: 'membership-a', roles: [{ role: { permissions: [{ permission: { key: 'members:read' } }] } }] });
    const response = await request('members?status=all&limit=1000', 'GET');
    expect(response.status).toBe(400);
    expect(admin.listMembers).not.toHaveBeenCalled();
  });

  it('denies role administration without roles:manage before invoking the service', async () => {
    const response = await request('roles/role-a/permissions', 'PUT', {
      permissionKeys: ['tasks:read'],
    });
    expect(response.status).toBe(403);
    expect(admin.setRolePermissions).not.toHaveBeenCalled();
  });

  it('denies member administration without members:manage before invoking the service', async () => {
    const response = await request('members/member-a/status', 'PATCH', {
      status: 'suspended',
    });
    expect(response.status).toBe(403);
    expect(admin.updateMembershipStatus).not.toHaveBeenCalled();
  });

  it('allows role permission updates only with roles:manage and passes trusted tenant context', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'roles:manage' } }] } }],
    });
    const response = await request('roles/role-a/permissions', 'PUT', {
      permissionKeys: ['tasks:read'],
    });
    expect(response.status).toBe(200);
    expect(admin.setRolePermissions).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-a',
        membershipId: 'membership-a',
        userId: 'user-a',
      }),
      'role-a',
      ['tasks:read'],
    );
  });

  it('allows member status changes only with members:manage', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'members:manage' } }] } }],
    });
    const response = await request('members/member-a/status', 'PATCH', {
      status: 'suspended',
    });
    expect(response.status).toBe(200);
    expect(admin.updateMembershipStatus).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-a', userId: 'user-a' }),
      'member-a',
      'suspended',
    );
  });

  it('rejects malformed permission payloads before invoking the service', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'roles:manage' } }] } }],
    });
    const response = await request('roles/role-a/permissions', 'PUT', {
      permissionKeys: 'tasks:read',
    });
    expect(response.status).toBe(400);
    expect(admin.setRolePermissions).not.toHaveBeenCalled();
  });

  it('denies role assignment without roles:manage before invoking the service', async () => {
    const response = await request('members/member-a/roles/role-a', 'POST');
    expect(response.status).toBe(403);
    expect(admin.assignRoleToMembership).not.toHaveBeenCalled();
  });

  it('allows role assignment only with roles:manage and passes trusted tenant context', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'roles:manage' } }] } }],
    });
    const response = await request('members/member-b/roles/role-b', 'POST');
    expect(response.status).toBe(201);
    expect(admin.assignRoleToMembership).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-a',
        membershipId: 'membership-a',
        userId: 'user-a',
      }),
      'member-b',
      'role-b',
    );
  });

  it('rejects unsupported membership statuses before invoking the service', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'members:manage' } }] } }],
    });
    const response = await request('members/member-a/status', 'PATCH', {
      status: 'deleted',
    });
    expect(response.status).toBe(400);
    expect(admin.updateMembershipStatus).not.toHaveBeenCalled();
  });


  it('denies role creation without roles:manage before invoking the service', async () => {
    const response = await request('roles', 'POST', { name: 'Shift Lead' });
    expect(response.status).toBe(403);
    expect(admin.createRole).not.toHaveBeenCalled();
  });

  it('allows role creation only with roles:manage and passes trusted tenant context', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'roles:manage' } }] } }],
    });
    const response = await request('roles', 'POST', {
      name: 'Shift Lead',
      description: 'Operations supervisor',
    });
    expect(response.status).toBe(201);
    expect(admin.createRole).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-a', membershipId: 'membership-a', userId: 'user-a' }),
      { name: 'Shift Lead', description: 'Operations supervisor' },
    );
  });

  it('rejects malformed role creation payloads before invoking the service', async () => {
    membershipFindFirst.mockResolvedValue({
      id: 'membership-a',
      roles: [{ role: { permissions: [{ permission: { key: 'roles:manage' } }] } }],
    });
    const response = await request('roles', 'POST', { name: 123, description: 'bad' });
    expect(response.status).toBe(400);
    expect(admin.createRole).not.toHaveBeenCalled();
  });
});