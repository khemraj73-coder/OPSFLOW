import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { AuthorizationAdminService } from '../auth/authorization-admin.service';
import { TenantContext } from '../auth/auth.types';
import { TenantDirectoryService } from '../tenancy/tenant-directory.service';
import { PrismaService } from './prisma.service';

describe('tenant isolation constraints and services', () => {
  const prisma = new PrismaService();
  const suffix = crypto.randomUUID();
  const organizationIds: string[] = [];
  const userEmails: string[] = [];
  const directory = new TenantDirectoryService(prisma);
  const authorizationAdmin = new AuthorizationAdminService(prisma);

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (organizationIds.length) {
      await prisma.organization.deleteMany({
        where: { id: { in: organizationIds } },
      });
    }
    if (userEmails.length) {
      await prisma.user.deleteMany({
        where: { email: { in: userEmails } },
      });
    }
    await prisma.$disconnect();
  });

  it('rejects assigning a role from one organization to another organization membership at the database layer', async () => {
    const organizationA = await prisma.organization.create({
      data: { name: 'Tenant A', slug: `tenant-a-${suffix}` },
    });
    const organizationB = await prisma.organization.create({
      data: { name: 'Tenant B', slug: `tenant-b-${suffix}` },
    });
    organizationIds.push(organizationA.id, organizationB.id);

    const email = `isolation-${suffix}@example.test`;
    userEmails.push(email);
    const user = await prisma.user.create({
      data: { email, displayName: 'Isolation Test' },
    });
    const membershipB = await prisma.membership.create({
      data: { organizationId: organizationB.id, userId: user.id },
    });
    const roleA = await prisma.role.create({
      data: { organizationId: organizationA.id, name: 'Tenant A Admin' },
    });

    await expect(
      prisma.membershipRole.create({
        data: {
          organizationId: organizationB.id,
          membershipId: membershipB.id,
          roleId: roleA.id,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it('returns only sites, departments and locations owned by the authorized tenant', async () => {
    const organizationA = await prisma.organization.create({
      data: { name: 'Directory Tenant A', slug: `directory-a-${suffix}` },
    });
    const organizationB = await prisma.organization.create({
      data: { name: 'Directory Tenant B', slug: `directory-b-${suffix}` },
    });
    organizationIds.push(organizationA.id, organizationB.id);

    const [siteA, siteB] = await Promise.all([
      prisma.site.create({
        data: {
          organizationId: organizationA.id,
          name: 'A Site',
          code: `A-${suffix}`,
        },
      }),
      prisma.site.create({
        data: {
          organizationId: organizationB.id,
          name: 'B Site',
          code: `B-${suffix}`,
        },
      }),
    ]);
    const [departmentA, departmentB] = await Promise.all([
      prisma.department.create({
        data: {
          organizationId: organizationA.id,
          siteId: siteA.id,
          name: 'A Department',
          code: `DA-${suffix}`,
        },
      }),
      prisma.department.create({
        data: {
          organizationId: organizationB.id,
          siteId: siteB.id,
          name: 'B Department',
          code: `DB-${suffix}`,
        },
      }),
    ]);
    await Promise.all([
      prisma.location.create({
        data: {
          organizationId: organizationA.id,
          siteId: siteA.id,
          departmentId: departmentA.id,
          name: 'A Location',
          code: `LA-${suffix}`,
        },
      }),
      prisma.location.create({
        data: {
          organizationId: organizationB.id,
          siteId: siteB.id,
          departmentId: departmentB.id,
          name: 'B Location',
          code: `LB-${suffix}`,
        },
      }),
    ]);

    const tenantA: TenantContext = {
      organizationId: organizationA.id,
      membershipId: 'test-membership-a',
      userId: 'test-user-a',
      permissionKeys: ['sites:read', 'departments:read', 'locations:read'],
    };

    const [sites, departments, locations] = await Promise.all([
      directory.listSites(tenantA),
      directory.listDepartments(tenantA),
      directory.listLocations(tenantA),
    ]);

    expect(sites.map((site) => site.id)).toEqual([siteA.id]);
    expect(departments.map((department) => department.id)).toEqual([departmentA.id]);
    expect(locations).toHaveLength(1);
    expect(locations[0]?.code).toBe(`LA-${suffix}`);
  });

  it('prevents tenant A authorization context from mutating tenant B membership or role', async () => {
    const organizationA = await prisma.organization.create({
      data: { name: 'Admin Tenant A', slug: `admin-a-${suffix}` },
    });
    const organizationB = await prisma.organization.create({
      data: { name: 'Admin Tenant B', slug: `admin-b-${suffix}` },
    });
    organizationIds.push(organizationA.id, organizationB.id);

    const email = `admin-isolation-${suffix}@example.test`;
    userEmails.push(email);
    const user = await prisma.user.create({
      data: { email, displayName: 'Admin Isolation Test' },
    });
    const membershipB = await prisma.membership.create({
      data: { organizationId: organizationB.id, userId: user.id },
    });
    const roleA = await prisma.role.create({
      data: { organizationId: organizationA.id, name: 'Tenant A Role' },
    });
    const roleB = await prisma.role.create({
      data: { organizationId: organizationB.id, name: 'Tenant B Role' },
    });
    const tenantA: TenantContext = {
      organizationId: organizationA.id,
      membershipId: 'test-admin-membership-a',
      userId: user.id,
      permissionKeys: ['roles:manage', 'members:manage'],
    };

    await expect(
      authorizationAdmin.assignRoleToMembership(tenantA, membershipB.id, roleA.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      authorizationAdmin.setRolePermissions(tenantA, roleB.id, ['tasks:read']),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      authorizationAdmin.updateMembershipStatus(tenantA, membershipB.id, 'suspended'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const unchanged = await prisma.membership.findUniqueOrThrow({
      where: { id: membershipB.id },
      select: { status: true },
    });
    expect(unchanged.status).toBe('active');
    expect(
      await prisma.membershipRole.count({
        where: { membershipId: membershipB.id },
      }),
    ).toBe(0);
    expect(
      await prisma.auditEvent.count({
        where: { organizationId: organizationA.id },
      }),
    ).toBe(0);
  });

  it('rejects a suspended user with an active membership using the real database', async () => {
    const organization = await prisma.organization.create({
      data: { name: 'Suspended User Tenant', slug: `suspended-${suffix}` },
    });
    organizationIds.push(organization.id);

    const email = `suspended-user-${suffix}@example.test`;
    userEmails.push(email);
    const user = await prisma.user.create({
      data: { email, displayName: 'Suspended User', status: 'suspended' },
    });
    await prisma.membership.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        status: 'active',
      },
    });

    const guard = new TenantAccessGuard(prisma, new Reflector());
    const request: Partial<AuthenticatedRequest> = {
      user: { userId: user.id, authSubject: 'issuer|suspended-subject' },
      params: { organizationId: organization.id },
    };
    const handler = () => undefined;
    class TestController {}
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => handler,
      getClass: () => TestController,
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });


  it('rejects cross-tenant work item and handover relations at the PostgreSQL layer', async () => {
    const organizationA = await prisma.organization.create({
      data: { name: 'Operations Tenant A', slug: `operations-a-${suffix}` },
    });
    const organizationB = await prisma.organization.create({
      data: { name: 'Operations Tenant B', slug: `operations-b-${suffix}` },
    });
    organizationIds.push(organizationA.id, organizationB.id);

    const email = `operations-isolation-${suffix}@example.test`;
    userEmails.push(email);
    const user = await prisma.user.create({
      data: { email, displayName: 'Operations Isolation User' },
    });
    const [membershipA, membershipB] = await Promise.all([
      prisma.membership.create({
        data: { organizationId: organizationA.id, userId: user.id },
      }),
      prisma.membership.create({
        data: { organizationId: organizationB.id, userId: user.id },
      }),
    ]);

    await expect(
      prisma.workItem.create({
        data: {
          organizationId: organizationA.id,
          reference: `WI-X-${suffix.slice(0, 8)}`,
          title: 'Cross-tenant creator test',
          createdByMembershipId: membershipB.id,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });

    const workItemB = await prisma.workItem.create({
      data: {
        organizationId: organizationB.id,
        reference: `WI-B-${suffix.slice(0, 8)}`,
        title: 'Tenant B work item',
        createdByMembershipId: membershipB.id,
      },
    });
    const handoverA = await prisma.handover.create({
      data: {
        organizationId: organizationA.id,
        reference: `HO-A-${suffix.slice(0, 8)}`,
        title: 'Tenant A handover',
        outgoingMembershipId: membershipA.id,
        incomingMembershipId: membershipA.id,
      },
    });

    await expect(
      prisma.handoverItem.create({
        data: {
          organizationId: organizationA.id,
          handoverId: handoverA.id,
          workItemId: workItemB.id,
          ownerMembershipId: membershipA.id,
          titleSnapshot: workItemB.title,
          statusSnapshot: workItemB.status,
          prioritySnapshot: workItemB.priority,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });



  it('rejects cross-tenant incident reporters, corrective actions and notification recipients', async () => {
    const organizationA = await prisma.organization.create({
      data: { name: 'Incident Tenant A', slug: `incident-a-${suffix}` },
    });
    const organizationB = await prisma.organization.create({
      data: { name: 'Incident Tenant B', slug: `incident-b-${suffix}` },
    });
    organizationIds.push(organizationA.id, organizationB.id);

    const email = `incident-isolation-${suffix}@example.test`;
    userEmails.push(email);
    const user = await prisma.user.create({
      data: { email, displayName: 'Incident Isolation User' },
    });
    const [membershipA, membershipB] = await Promise.all([
      prisma.membership.create({
        data: { organizationId: organizationA.id, userId: user.id },
      }),
      prisma.membership.create({
        data: { organizationId: organizationB.id, userId: user.id },
      }),
    ]);

    await expect(
      prisma.incident.create({
        data: {
          organizationId: organizationA.id,
          reference: `IN-X-${suffix.slice(0, 8)}`,
          title: 'Cross-tenant reporter test',
          category: 'operations',
          reporterMembershipId: membershipB.id,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });

    const incidentB = await prisma.incident.create({
      data: {
        organizationId: organizationB.id,
        reference: `IN-B-${suffix.slice(0, 8)}`,
        title: 'Tenant B incident',
        category: 'operations',
        reporterMembershipId: membershipB.id,
      },
    });

    await expect(
      prisma.correctiveAction.create({
        data: {
          organizationId: organizationA.id,
          incidentId: incidentB.id,
          ownerMembershipId: membershipA.id,
          title: 'Cross-tenant corrective action',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });

    await expect(
      prisma.notification.create({
        data: {
          organizationId: organizationA.id,
          recipientMembershipId: membershipB.id,
          type: 'test',
          title: 'Cross-tenant notification',
          body: 'This must be rejected',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });


});
