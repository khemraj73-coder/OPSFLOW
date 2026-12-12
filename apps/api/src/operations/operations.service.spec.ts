import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TenantContext } from '../auth/auth.types';
import { OperationsService } from './operations.service';

describe('OperationsService', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'membership-a',
    userId: 'user-a',
    permissionKeys: ['tasks:manage', 'handover:manage'],
  };

  const makeTransaction = () => ({
    membership: { findFirst: jest.fn() },
    workItem: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn(),
      updateMany: jest.fn(),
    },
    workItemActivity: { create: jest.fn() },
    workItemComment: { create: jest.fn() },
    handover: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
      findFirstOrThrow: jest.fn(),
    },
    handoverItem: { create: jest.fn(), update: jest.fn() },
    handoverRevision: {
      aggregate: jest.fn().mockResolvedValue({ _max: { revisionNumber: null } }),
      create: jest.fn(),
    },
    auditEvent: { create: jest.fn() },
    notification: { create: jest.fn() },
  });

  let tx: ReturnType<typeof makeTransaction>;
  let prisma: {
    $transaction: jest.Mock;
    workItem: { findFirst: jest.Mock; findMany: jest.Mock };
    handover: { findFirst: jest.Mock; findMany: jest.Mock };
  };
  let service: OperationsService;

  beforeEach(() => {
    tx = makeTransaction();
    tx.membership.findFirst.mockResolvedValue({ id: 'membership-a' });
    prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
      workItem: { findFirst: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      handover: { findFirst: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new OperationsService(prisma as unknown as PrismaService);
  });

  it('creates a tenant-owned work item with activity and audit in one transaction', async () => {
    const created = {
      id: 'task-a',
      organizationId: 'org-a',
      reference: 'WI-12345678',
      title: 'Check cold-room temperature',
      status: 'open',
    };
    tx.workItem.create.mockResolvedValue(created);

    await expect(
      service.createWorkItem(tenant, { title: 'Check cold-room temperature' }),
    ).resolves.toEqual(created);

    expect(tx.workItem.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-a',
          createdByMembershipId: 'membership-a',
          status: 'open',
        }),
      }),
    );
    expect(tx.workItemActivity.create).toHaveBeenCalled();
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });

  it('rejects writes when the actor membership is no longer active', async () => {
    tx.membership.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createWorkItem(tenant, { title: 'Unsafe write' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.workItem.create).not.toHaveBeenCalled();
  });

  it('uses a tenant and version predicate for status transitions', async () => {
    tx.workItem.findFirst.mockResolvedValue({
      id: 'task-a',
      organizationId: 'org-a',
      status: 'assigned',
      version: 1,
      assignedToMembershipId: 'membership-b',
    });
    tx.workItem.updateMany.mockResolvedValue({ count: 1 });
    tx.workItem.findFirstOrThrow.mockResolvedValue({
      id: 'task-a',
      status: 'in_progress',
      version: 2,
    });

    await service.transitionWorkItem(tenant, 'task-a', 'in_progress', 1);

    expect(tx.workItem.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'task-a',
        organizationId: 'org-a',
        version: 1,
        status: 'assigned',
      },
      data: { status: 'in_progress', version: { increment: 1 } },
    });
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });

  it('rejects invalid transitions before updating the work item', async () => {
    tx.workItem.findFirst.mockResolvedValue({
      id: 'task-a',
      organizationId: 'org-a',
      status: 'closed',
      version: 2,
    });
    await expect(
      service.transitionWorkItem(tenant, 'task-a', 'in_progress', 2),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.workItem.updateMany).not.toHaveBeenCalled();
  });

  it('rejects stale optimistic versions without changing the work item', async () => {
    tx.workItem.findFirst.mockResolvedValue({
      id: 'task-a',
      organizationId: 'org-a',
      status: 'assigned',
      version: 2,
    });
    await expect(
      service.transitionWorkItem(tenant, 'task-a', 'in_progress', 1),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.workItem.updateMany).not.toHaveBeenCalled();
  });

  it('rejects cross-tenant work items when adding handover items', async () => {
    tx.handover.findFirst.mockResolvedValue({ id: 'handover-a', status: 'draft', version: 1 });
    tx.handover.updateMany.mockResolvedValue({ count: 1 });
    tx.workItem.findFirst.mockResolvedValue(null);

    await expect(
      service.addHandoverItem(tenant, 'handover-a', {
        workItemId: 'task-from-org-b',
        ownerMembershipId: 'membership-a',
      }),
    ).rejects.toBeInstanceOf(Error);

    expect(tx.handoverItem.create).not.toHaveBeenCalled();
  });

  it('requires every handover item to receive exactly one valid acknowledgement', async () => {
    tx.handover.findFirst.mockResolvedValue({
      id: 'handover-a',
      status: 'submitted',
      version: 2,
      items: [{ id: 'item-a' }, { id: 'item-b' }],
    });
    await expect(
      service.acknowledgeHandover(tenant, 'handover-a', [
        { itemId: 'item-a', status: 'accepted' },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.handover.updateMany).not.toHaveBeenCalled();
    expect(tx.handoverItem.update).not.toHaveBeenCalled();
  });

  it('assigns only to an active same-tenant membership with optimistic concurrency', async () => {
    tx.workItem.findFirst.mockResolvedValue({
      id: 'task-a',
      organizationId: 'org-a',
      status: 'open',
      version: 3,
      assignedToMembershipId: null,
    });
    tx.workItem.updateMany.mockResolvedValue({ count: 1 });
    tx.workItem.findFirstOrThrow.mockResolvedValue({
      id: 'task-a',
      status: 'assigned',
      assignedToMembershipId: 'membership-b',
      version: 4,
    });

    await service.assignWorkItem(tenant, 'task-a', 'membership-b', 3);

    expect(tx.membership.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'membership-b',
          organizationId: 'org-a',
          status: 'active',
        }),
      }),
    );
    expect(tx.workItem.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'task-a', organizationId: 'org-a', version: 3 }),
      }),
    );
    expect(tx.auditEvent.create).toHaveBeenCalled();
    expect(tx.notification.create).toHaveBeenCalledTimes(1);
  });

  it('submits a draft handover only after it has at least one item', async () => {
    tx.handover.findFirst.mockResolvedValue({
      id: 'handover-a',
      status: 'draft',
      version: 1,
      incomingMembershipId: 'membership-b',
      title: 'Morning handover',
      reference: 'HO-123',
      items: [{ id: 'handover-item-a' }],
    });
    tx.handover.updateMany.mockResolvedValue({ count: 1 });
    tx.handover.findFirstOrThrow.mockResolvedValue({
      id: 'handover-a',
      status: 'submitted',
      version: 2,
      reference: 'HO-123',
      title: 'Morning handover',
      items: [{ id: 'handover-item-a' }],
    });

    await service.submitHandover(tenant, 'handover-a');

    expect(tx.handover.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'handover-a',
          organizationId: 'org-a',
          status: 'draft',
          version: 1,
        }),
      }),
    );
    expect(tx.handoverRevision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          handoverId: 'handover-a',
          revisionNumber: 1,
          eventType: 'submitted',
        }),
      }),
    );
    expect(tx.auditEvent.create).toHaveBeenCalled();
    expect(tx.notification.create).toHaveBeenCalledTimes(1);
  });

  it('acknowledges all items atomically for the assigned incoming member', async () => {
    tx.handover.findFirst.mockResolvedValue({
      id: 'handover-a',
      status: 'submitted',
      version: 2,
      outgoingMembershipId: 'membership-b',
      title: 'Morning handover',
      reference: 'HO-123',
      items: [{ id: 'item-a' }],
    });
    tx.handover.updateMany.mockResolvedValue({ count: 1 });
    tx.handover.findFirstOrThrow.mockResolvedValue({
      id: 'handover-a',
      status: 'acknowledged',
      version: 3,
      reference: 'HO-123',
      title: 'Morning handover',
      items: [{ id: 'item-a', acknowledgementStatus: 'accepted', incomingNote: 'Received' }],
    });

    await service.acknowledgeHandover(tenant, 'handover-a', [
      { itemId: 'item-a', status: 'accepted', note: 'Received' },
    ]);

    expect(tx.handoverItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'item-a' },
        data: expect.objectContaining({ acknowledgementStatus: 'accepted' }),
      }),
    );
    expect(tx.handover.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'handover-a',
          incomingMembershipId: 'membership-a',
          status: 'submitted',
          version: 2,
        }),
      }),
    );
    expect(tx.handoverRevision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          handoverId: 'handover-a',
          revisionNumber: 1,
          eventType: 'acknowledged',
        }),
      }),
    );
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });


  it('creates an amendment as a new linked handover and preserves the original', async () => {
    tx.handover.findFirst.mockResolvedValue({
      id: 'handover-original',
      organizationId: 'org-a',
      reference: 'HO-ORIGINAL',
      title: 'Morning handover',
      summary: 'Outstanding work',
      status: 'acknowledged',
      outgoingMembershipId: 'membership-a',
      incomingMembershipId: 'membership-b',
      items: [{
        id: 'original-item',
        workItemId: 'task-a',
        ownerMembershipId: 'membership-b',
        titleSnapshot: 'Inspect equipment',
        statusSnapshot: 'ready_for_handover',
        prioritySnapshot: 'high',
        exceptionDescription: null,
      }],
    });
    tx.handover.create.mockResolvedValue({
      id: 'handover-amendment',
      reference: 'HO-AMENDMENT',
      title: 'Morning handover',
      summary: 'Outstanding work',
      status: 'draft',
      outgoingMembershipId: 'membership-a',
      incomingMembershipId: 'membership-b',
      parentHandoverId: 'handover-original',
      amendmentReason: 'Add a missing equipment note',
    });
    tx.handoverItem.create.mockResolvedValue({
      id: 'amended-item',
      workItemId: 'task-a',
      ownerMembershipId: 'membership-b',
      titleSnapshot: 'Inspect equipment',
      statusSnapshot: 'ready_for_handover',
      prioritySnapshot: 'high',
      acknowledgementStatus: 'pending',
    });

    const amendment = await service.createHandoverAmendment(
      tenant,
      'handover-original',
      'Add a missing equipment note',
    );

    expect(amendment.id).toBe('handover-amendment');
    expect(amendment.items).toHaveLength(1);
    expect(tx.handover.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        parentHandoverId: 'handover-original',
        amendmentReason: 'Add a missing equipment note',
      }),
    }));
    expect(tx.handoverItem.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        handoverId: 'handover-amendment',
        workItemId: 'task-a',
        titleSnapshot: 'Inspect equipment',
      }),
    }));
    expect(tx.handoverRevision.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ eventType: 'amendment_created', handoverId: 'handover-amendment' }),
    }));
    expect(tx.notification.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        recipientMembershipId: 'membership-b',
        type: 'handover.amendment_requested',
      }),
    }));
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });

  it('returns task details and activity only from the current tenant', async () => {
    const item = { id: 'task-a', organizationId: 'org-a', comments: [], activities: [] };
    prisma.workItem.findFirst.mockResolvedValue(item);

    await expect(service.getWorkItem(tenant, 'task-a')).resolves.toEqual(item);

    expect(prisma.workItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'task-a', organizationId: 'org-a' },
        include: expect.objectContaining({
          comments: expect.any(Object),
          activities: expect.any(Object),
        }),
      }),
    );
  });

  it('returns handover details only from the current tenant', async () => {
    const handover = { id: 'handover-a', organizationId: 'org-a', items: [] };
    prisma.handover.findFirst.mockResolvedValue(handover);

    await expect(service.getHandover(tenant, 'handover-a')).resolves.toEqual(handover);

    expect(prisma.handover.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'handover-a', organizationId: 'org-a' },
        include: {
          items: { orderBy: { createdAt: 'asc' } },
          revisions: { orderBy: { revisionNumber: 'asc' } },
          parentHandover: { select: { id: true, reference: true, status: true } },
          amendments: {
            select: { id: true, reference: true, status: true, amendmentReason: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
    );
  });


  it('creates exactly one assignment notification for a newly assigned task', async () => {
    tx.membership.findFirst
      .mockResolvedValueOnce({ id: 'membership-a' })
      .mockResolvedValueOnce({ id: 'membership-b' });
    tx.workItem.create.mockResolvedValue({
      id: 'task-a',
      organizationId: 'org-a',
      reference: 'WI-123',
      title: 'Inspect equipment',
      status: 'assigned',
    });

    await service.createWorkItem(tenant, {
      title: 'Inspect equipment',
      assignedToMembershipId: 'membership-b',
    });

    expect(tx.notification.create).toHaveBeenCalledTimes(1);
    expect(tx.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          recipientMembershipId: 'membership-b',
          type: 'work_item.assigned',
        }),
      }),
    );
  });


  it('applies tenant-scoped stable pagination to work item lists', async () => {
    await service.listWorkItems(tenant, { limit: 25, offset: 50 });
    expect(prisma.workItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-a' },
        orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        take: 25,
        skip: 50,
      }),
    );
  });

  it('applies tenant-scoped pagination to handover lists', async () => {
    await service.listHandovers(tenant, 'submitted', 40, 80);
    expect(prisma.handover.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-a', status: 'submitted' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 40,
        skip: 80,
      }),
    );
  });

  it('applies search filters inside the active tenant for work items', async () => {
    await service.listWorkItems(tenant, { search: 'pump' });
    expect(prisma.workItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'org-a',
          OR: [
            { reference: { contains: 'pump', mode: 'insensitive' } },
            { title: { contains: 'pump', mode: 'insensitive' } },
            { description: { contains: 'pump', mode: 'insensitive' } },
          ],
        },
      }),
    );
  });

  it('applies search filters inside the active tenant for handovers', async () => {
    await service.listHandovers(tenant, undefined, 50, 0, 'night shift');
    expect(prisma.handover.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'org-a',
          OR: [
            { reference: { contains: 'night shift', mode: 'insensitive' } },
            { title: { contains: 'night shift', mode: 'insensitive' } },
            { summary: { contains: 'night shift', mode: 'insensitive' } },
          ],
        },
      }),
    );
  });
});