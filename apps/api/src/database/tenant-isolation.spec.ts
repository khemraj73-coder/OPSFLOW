import { PrismaService } from './prisma.service';

describe('tenant isolation constraints', () => {
  const prisma = new PrismaService();
  const suffix = crypto.randomUUID();
  const organizationIds: string[] = [];
  const userEmails: string[] = [];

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

  it('rejects assigning a role from one organization to another organization membership', async () => {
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
      data: {
        organizationId: organizationB.id,
        userId: user.id,
      },
    });
    const roleA = await prisma.role.create({
      data: {
        organizationId: organizationA.id,
        name: 'Tenant A Admin',
      },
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
});
