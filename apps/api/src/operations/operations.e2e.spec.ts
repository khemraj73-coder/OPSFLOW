import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NextFunction, Request, Response as ExpressResponse } from 'express';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../modules/app.module';
import { PrismaService } from '../database/prisma.service';
import { AuthorizationAdminService } from '../auth/authorization-admin.service';

describe('Operations end-to-end HTTP workflow', () => {
  jest.setTimeout(20_000);
  let app: INestApplication;
  let prisma: PrismaService;
  let organizationId: string;
  let outgoingMembershipId: string;
  let incomingMembershipId: string;
  let outgoingUserId: string;
  let incomingUserId: string;
  let outgoingEmail: string;
  let incomingEmail: string;

  const suffix = randomUUID();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use((request: Request, _response: ExpressResponse, next: NextFunction): void => {
      const testRequest = request as Request & {
        user?: { userId: string; authSubject: string };
      };
      const principal = request.header('x-test-principal');
      if (principal === 'outgoing') {
        testRequest.user = {
          userId: outgoingUserId,
          authSubject: 'https://e2e.identity.example|outgoing',
        };
      } else if (principal === 'incoming') {
        testRequest.user = {
          userId: incomingUserId,
          authSubject: 'https://e2e.identity.example|incoming',
        };
      }
      next();
    });

    await app.listen(0, '127.0.0.1');
    prisma = app.get(PrismaService);

    const organization = await prisma.organization.create({
      data: { name: 'Operations E2E', slug: `operations-e2e-${suffix}` },
    });
    organizationId = organization.id;

    outgoingEmail = `outgoing-${suffix}@example.test`;
    incomingEmail = `incoming-${suffix}@example.test`;
    const [outgoingUser, incomingUser] = await Promise.all([
      prisma.user.create({
        data: {
          email: outgoingEmail,
          displayName: 'Outgoing Operator',
          authSubject: 'https://e2e.identity.example|outgoing',
        },
      }),
      prisma.user.create({
        data: {
          email: incomingEmail,
          displayName: 'Incoming Operator',
          authSubject: 'https://e2e.identity.example|incoming',
        },
      }),
    ]);
    outgoingUserId = outgoingUser.id;
    incomingUserId = incomingUser.id;

    const [outgoingMembership, incomingMembership] = await Promise.all([
      prisma.membership.create({
        data: { organizationId, userId: outgoingUserId, status: 'active' },
      }),
      prisma.membership.create({
        data: { organizationId, userId: incomingUserId, status: 'active' },
      }),
    ]);
    outgoingMembershipId = outgoingMembership.id;
    incomingMembershipId = incomingMembership.id;

    await new AuthorizationAdminService(prisma).seedPermissionCatalog();
    const role = await prisma.role.create({
      data: { organizationId, name: `Operations E2E Role ${suffix.slice(0, 8)}` },
    });
    const requiredKeys = [
      'tasks:read',
      'tasks:manage',
      'handover:read',
      'handover:manage',
      'notifications:read',
      'dashboard:read',
      'incidents:read',
      'incidents:manage',
    ];
    const permissions = await prisma.permission.findMany({
      where: { key: { in: requiredKeys } },
      select: { id: true, key: true },
    });
    if (permissions.length !== requiredKeys.length) {
      throw new Error('Operations E2E permission catalog is incomplete');
    }
    await prisma.rolePermission.createMany({
      data: permissions.map((permission) => ({
        organizationId,
        roleId: role.id,
        permissionId: permission.id,
      })),
    });
    await prisma.membershipRole.createMany({
      data: [
        { organizationId, membershipId: outgoingMembershipId, roleId: role.id },
        { organizationId, membershipId: incomingMembershipId, roleId: role.id },
      ],
    });
  });

  afterAll(async () => {
    if (organizationId) {
      await prisma.organization.deleteMany({ where: { id: organizationId } });
    }
    if (outgoingEmail || incomingEmail) {
      const emails = [outgoingEmail, incomingEmail].filter(
        (email): email is string => Boolean(email),
      );
      await prisma.user.deleteMany({ where: { email: { in: emails } } });
    }
    await app.close();
  });

  const callApi = async (
    path: string,
    principal: 'outgoing' | 'incoming',
    method = 'GET',
    body?: unknown,
  ): Promise<Response> => {
    const headers: Record<string, string> = { 'x-test-principal': principal };
    if (body !== undefined) headers['content-type'] = 'application/json';
    return fetch(
      `${await app.getUrl()}/api/v1/organizations/${organizationId}${path}`,
      {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      },
    );
  };

  it('completes task ownership, handover submission, acknowledgement and notifications', async () => {
    const createTaskResponse = await callApi(
      '/tasks',
      'outgoing',
      'POST',
      {
        title: 'Inspect and secure service trolley',
        category: 'equipment',
        priority: 'high',
        assignedToMembershipId: incomingMembershipId,
      },
    );
    expect(createTaskResponse.status).toBe(201);
    const task = (await createTaskResponse.json()) as { id: string; version: number };
    expect(task.id).toBeTruthy();

    const startTaskResponse = await callApi(
      `/tasks/${task.id}/transitions`,
      'incoming',
      'POST',
      { status: 'in_progress', version: 1 },
    );
    expect(startTaskResponse.status).toBe(201);

    const commentResponse = await callApi(
      `/tasks/${task.id}/comments`,
      'incoming',
      'POST',
      { body: 'Inspection started; no safety issue found so far.' },
    );
    expect(commentResponse.status).toBe(201);

    const readyResponse = await callApi(
      `/tasks/${task.id}/transitions`,
      'incoming',
      'POST',
      { status: 'ready_for_handover', version: 2 },
    );
    expect(readyResponse.status).toBe(201);

    const createHandoverResponse = await callApi(
      '/handovers',
      'outgoing',
      'POST',
      {
        title: 'Evening shift handover',
        summary: 'Outstanding equipment follow-up',
        incomingMembershipId,
      },
    );
    expect(createHandoverResponse.status).toBe(201);
    const handover = (await createHandoverResponse.json()) as { id: string };

    const addItemResponse = await callApi(
      `/handovers/${handover.id}/items`,
      'outgoing',
      'POST',
      {
        workItemId: task.id,
        ownerMembershipId: incomingMembershipId,
      },
    );
    expect(addItemResponse.status).toBe(201);

    const submitResponse = await callApi(
      `/handovers/${handover.id}/submit`,
      'outgoing',
      'POST',
    );
    expect(submitResponse.status).toBe(201);

    const submittedHandover = await prisma.handover.findFirstOrThrow({
      where: { id: handover.id, organizationId },
      include: { items: true },
    });
    expect(submittedHandover.status).toBe('submitted');
    expect(submittedHandover.items).toHaveLength(1);

    const acknowledgeResponse = await callApi(
      `/handovers/${handover.id}/acknowledge`,
      'incoming',
      'POST',
      {
        items: [
          {
            itemId: submittedHandover.items[0]?.id,
            status: 'accepted',
            note: 'Received and understood.',
          },
        ],
      },
    );
    expect(acknowledgeResponse.status).toBe(201);

    const taskDetailResponse = await callApi(`/tasks/${task.id}`, 'outgoing');
    expect(taskDetailResponse.status).toBe(200);
    const taskDetail = (await taskDetailResponse.json()) as {
      status: string;
      comments: Array<{ body: string }>;
      activities: Array<{ action: string }>;
    };
    expect(taskDetail.status).toBe('ready_for_handover');
    expect(taskDetail.comments).toHaveLength(1);
    expect(taskDetail.activities.length).toBeGreaterThanOrEqual(4);

    const handoverDetailResponse = await callApi(
      `/handovers/${handover.id}`,
      'incoming',
    );
    expect(handoverDetailResponse.status).toBe(200);
    const handoverDetail = (await handoverDetailResponse.json()) as {
      status: string;
      items: Array<{ acknowledgementStatus: string }>;
      revisions: Array<{ revisionNumber: number; eventType: string; snapshot: { status?: string; items?: unknown[] } }>;
    };
    expect(handoverDetail.status).toBe('acknowledged');
    expect(handoverDetail.items[0]?.acknowledgementStatus).toBe('accepted');
    expect(handoverDetail.revisions.map((revision) => revision.eventType)).toEqual([
      'submitted',
      'acknowledged',
    ]);
    expect(handoverDetail.revisions.map((revision) => revision.revisionNumber)).toEqual([1, 2]);
    expect(handoverDetail.revisions[0]?.snapshot.status).toBe('submitted');
    expect(handoverDetail.revisions[1]?.snapshot.status).toBe('acknowledged');
    expect(handoverDetail.revisions[0]?.snapshot.items).toHaveLength(1);

    const amendmentResponse = await callApi(
      `/handovers/${handover.id}/amendments`,
      'outgoing',
      'POST',
      { reason: 'Add the missing inspection note after the shift review.' },
    );
    expect(amendmentResponse.status).toBe(201);
    const amendment = (await amendmentResponse.json()) as {
      id: string;
      parentHandoverId: string;
      amendmentReason: string;
      items: Array<{ id: string; acknowledgementStatus: string }>;
    };
    expect(amendment.parentHandoverId).toBe(handover.id);
    expect(amendment.amendmentReason).toBe('Add the missing inspection note after the shift review.');
    expect(amendment.items).toHaveLength(1);
    expect(amendment.items[0]?.acknowledgementStatus).toBe('pending');

    const amendmentSubmit = await callApi(
      `/handovers/${amendment.id}/submit`,
      'outgoing',
      'POST',
    );
    expect(amendmentSubmit.status).toBe(201);
    const amendmentAcknowledge = await callApi(
      `/handovers/${amendment.id}/acknowledge`,
      'incoming',
      'POST',
      { items: [{ itemId: amendment.items[0]?.id, status: 'accepted', note: 'Amended version received.' }] },
    );
    expect(amendmentAcknowledge.status).toBe(201);

    const originalAfterAmendment = await callApi(`/handovers/${handover.id}`, 'incoming');
    expect(originalAfterAmendment.status).toBe(200);
    const originalStillImmutable = (await originalAfterAmendment.json()) as {
      status: string;
      amendments: Array<{ id: string; amendmentReason: string }>;
      revisions: Array<{ revisionNumber: number; eventType: string }>;
    };
    expect(originalStillImmutable.status).toBe('acknowledged');
    expect(originalStillImmutable.revisions.map((revision) => revision.eventType)).toEqual([
      'submitted',
      'acknowledged',
    ]);
    expect(originalStillImmutable.amendments).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: amendment.id, amendmentReason: 'Add the missing inspection note after the shift review.' }),
    ]));

    const amendmentDetailResponse = await callApi(`/handovers/${amendment.id}`, 'incoming');
    expect(amendmentDetailResponse.status).toBe(200);
    const amendmentDetail = (await amendmentDetailResponse.json()) as {
      status: string;
      parentHandover: { id: string };
      revisions: Array<{ eventType: string; revisionNumber: number }>;
    };
    expect(amendmentDetail.status).toBe('acknowledged');
    expect(amendmentDetail.parentHandover.id).toBe(handover.id);
    expect(amendmentDetail.revisions.map((revision) => revision.eventType)).toEqual([
      'amendment_created',
      'submitted',
      'acknowledged',
    ]);
    expect(amendmentDetail.revisions.map((revision) => revision.revisionNumber)).toEqual([1, 2, 3]);

    const incidentCreateResponse = await callApi(
      '/incidents',
      'outgoing',
      'POST',
      { title: 'Equipment temperature excursion', category: 'equipment', severity: 'high' },
    );
    expect(incidentCreateResponse.status).toBe(201);
    const incident = (await incidentCreateResponse.json()) as { id: string; version: number; status: string };
    expect(incident.status).toBe('open');

    const incidentDetailResponse = await callApi(`/incidents/${incident.id}`, 'incoming');
    expect(incidentDetailResponse.status).toBe(200);
    const incidentDetail = (await incidentDetailResponse.json()) as {
      id: string;
      correctiveActions: Array<{ id: string; title: string }>;
    };
    expect(incidentDetail.id).toBe(incident.id);
    expect(incidentDetail.correctiveActions).toHaveLength(0);

    const correctiveActionResponse = await callApi(
      `/incidents/${incident.id}/corrective-actions`,
      'outgoing',
      'POST',
      { ownerMembershipId: incomingMembershipId, title: 'Inspect and calibrate probe' },
    );
    expect(correctiveActionResponse.status).toBe(201);
    const correctiveAction = (await correctiveActionResponse.json()) as { id: string; status: string };
    expect(correctiveAction.status).toBe('open');

    const correctiveActionDetailResponse = await callApi(
      `/corrective-actions/${correctiveAction.id}`,
      'incoming',
    );
    expect(correctiveActionDetailResponse.status).toBe(200);
    const correctiveActionDetail = (await correctiveActionDetailResponse.json()) as {
      title: string;
      incident: { id: string; reference: string };
    };
    expect(correctiveActionDetail.title).toBe('Inspect and calibrate probe');
    expect(correctiveActionDetail.incident.id).toBe(incident.id);

    const incidentStatusResponse = await callApi(
      `/incidents/${incident.id}/status`,
      'incoming',
      'PATCH',
      { status: 'investigating', version: 1 },
    );
    expect(incidentStatusResponse.status).toBe(200);
    const incidentAfterStatusChange = await callApi(`/incidents/${incident.id}`, 'outgoing');
    expect(incidentAfterStatusChange.status).toBe(200);
    expect(((await incidentAfterStatusChange.json()) as { status: string }).status).toBe('investigating');

    const immutableRevision = await prisma.handoverRevision.findFirstOrThrow({
      where: { handoverId: amendment.id, organizationId },
      orderBy: { revisionNumber: 'asc' },
    });
    await expect(
      prisma.handoverRevision.update({
        where: { id: immutableRevision.id },
        data: { reason: 'Attempted rewrite' },
      }),
    ).rejects.toThrow('handover revision records are immutable');

    const incomingNotificationsResponse = await callApi(
      '/notifications?unreadOnly=true',
      'incoming',
    );
    expect(incomingNotificationsResponse.status).toBe(200);
    const incomingNotifications = (await incomingNotificationsResponse.json()) as Array<{
      type: string;
    }>;
    expect(incomingNotifications.map((notification) => notification.type)).toEqual(
      expect.arrayContaining(['work_item.assigned', 'handover.acknowledgement_requested']),
    );

    const outgoingNotificationsResponse = await callApi(
      '/notifications?unreadOnly=true',
      'outgoing',
    );
    expect(outgoingNotificationsResponse.status).toBe(200);
    const outgoingNotifications = (await outgoingNotificationsResponse.json()) as Array<{
      type: string;
    }>;
    expect(outgoingNotifications.map((notification) => notification.type)).toContain(
      'handover.acknowledged',
    );

    const dashboardResponse = await callApi('/dashboard/operations', 'outgoing');
    expect(dashboardResponse.status).toBe(200);
    const dashboard = (await dashboardResponse.json()) as {
      workItems: { open: number };
      handovers: { awaitingAcknowledgement: number };
    };
    expect(dashboard.workItems.open).toBeGreaterThanOrEqual(1);
    expect(dashboard.handovers.awaitingAcknowledgement).toBe(0);
  });
});
