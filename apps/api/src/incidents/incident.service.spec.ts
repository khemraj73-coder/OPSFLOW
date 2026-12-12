import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TenantContext } from '../auth/auth.types';
import { IncidentService } from './incident.service';

describe('IncidentService', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'membership-a',
    userId: 'user-a',
    permissionKeys: ['incidents:manage', 'notifications:read', 'dashboard:read'],
  };

  const makeTx = () => ({
    membership: { findFirst: jest.fn() },
    site: { findFirst: jest.fn() },
    department: { findFirst: jest.fn() },
    incident: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn(), findFirstOrThrow: jest.fn() },
    correctiveAction: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn(), findFirstOrThrow: jest.fn() },
    notification: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn(), findFirstOrThrow: jest.fn() },
    auditEvent: { create: jest.fn() },
  });

  let tx: ReturnType<typeof makeTx>;
  let prisma: Record<string, unknown> & { $transaction: jest.Mock };
  let service: IncidentService;

  beforeEach(() => {
    tx = makeTx();
    tx.membership.findFirst.mockResolvedValue({ id: 'membership-a' });
    prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
      workItem: { count: jest.fn().mockResolvedValue(3) },
      handover: { count: jest.fn().mockResolvedValue(2) },
      incident: { count: jest.fn().mockResolvedValue(1), findFirst: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      correctiveAction: { count: jest.fn().mockResolvedValue(4), findFirst: jest.fn() },
      notification: { count: jest.fn().mockResolvedValue(5), findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new IncidentService(prisma as unknown as PrismaService);
  });

  it('creates a tenant-scoped incident with audit history', async () => {
    const incident = { id: 'incident-a', organizationId: 'org-a', severity: 'high' };
    tx.incident.create.mockResolvedValue(incident);

    await expect(
      service.createIncident(tenant, {
        title: 'Equipment temperature excursion',
        category: 'equipment',
        severity: 'high',
      }),
    ).resolves.toEqual(incident);

    expect(tx.incident.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-a',
          reporterMembershipId: 'membership-a',
          title: 'Equipment temperature excursion',
        }),
      }),
    );
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });

  it('rejects incident creation by a suspended or removed actor membership', async () => {
    tx.membership.findFirst.mockResolvedValue(null);
    await expect(
      service.createIncident(tenant, {
        title: 'Not allowed',
        category: 'operations',
        severity: 'medium',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.incident.create).not.toHaveBeenCalled();
  });

  it('returns an incident and its corrective actions within the active tenant', async () => {
    const incident = { id: 'incident-a', organizationId: 'org-a', correctiveActions: [] };
    (prisma.incident as { findFirst: jest.Mock }).findFirst.mockResolvedValue(incident);

    await expect(service.getIncident(tenant, 'incident-a')).resolves.toEqual(incident);
    expect((prisma.incident as { findFirst: jest.Mock }).findFirst).toHaveBeenCalledWith({
      where: { id: 'incident-a', organizationId: 'org-a' },
      include: { correctiveActions: { orderBy: { createdAt: 'asc' } } },
    });
  });

  it('does not reveal incidents outside the active tenant', async () => {
    (prisma.incident as { findFirst: jest.Mock }).findFirst.mockResolvedValue(null);
    await expect(service.getIncident(tenant, 'incident-other')).rejects.toThrow('Incident was not found');
  });

  it('returns a corrective action with a narrow incident summary inside the active tenant', async () => {
    const action = {
      id: 'action-a',
      organizationId: 'org-a',
      incident: { id: 'incident-a', reference: 'IN-123', title: 'Broken equipment', status: 'open', severity: 'high' },
    };
    (prisma.correctiveAction as { findFirst: jest.Mock }).findFirst.mockResolvedValue(action);

    await expect(service.getCorrectiveAction(tenant, 'action-a')).resolves.toEqual(action);
    expect((prisma.correctiveAction as { findFirst: jest.Mock }).findFirst).toHaveBeenCalledWith({
      where: { id: 'action-a', organizationId: 'org-a' },
      include: { incident: { select: { id: true, reference: true, title: true, status: true, severity: true } } },
    });
  });

  it('does not reveal corrective actions outside the active tenant', async () => {
    (prisma.correctiveAction as { findFirst: jest.Mock }).findFirst.mockResolvedValue(null);
    await expect(service.getCorrectiveAction(tenant, 'action-other')).rejects.toThrow('Corrective action was not found');
    expect((prisma.correctiveAction as { findFirst: jest.Mock }).findFirst).toHaveBeenCalledWith({
      where: { id: 'action-other', organizationId: 'org-a' },
      include: { incident: { select: { id: true, reference: true, title: true, status: true, severity: true } } },
    });
  });

  it('creates corrective actions and notifies the assigned active member', async () => {
    tx.incident.findFirst.mockResolvedValue({ id: 'incident-a', reference: 'IN-123' });
    tx.correctiveAction.create.mockResolvedValue({ id: 'action-a', title: 'Inspect unit' });

    await service.createCorrectiveAction(tenant, 'incident-a', {
      ownerMembershipId: 'membership-b',
      title: 'Inspect unit',
    });

    expect(tx.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-a',
          recipientMembershipId: 'membership-b',
          type: 'corrective_action.assigned',
        }),
      }),
    );
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });

  it('filters notification reads to the current tenant membership', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    (prisma.notification as { findMany: jest.Mock }).findMany = findMany;

    await service.listNotifications(tenant, { unreadOnly: true, limit: 10 });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        organizationId: 'org-a',
        recipientMembershipId: 'membership-a',
        readAt: null,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 10,
      skip: 0,
    });
  });

  it('returns a tenant-scoped operations dashboard summary', async () => {
    const summary = await service.getDashboardSummary(tenant);
    expect(summary.workItems.open).toBe(3);
    expect(summary.handovers.awaitingAcknowledgement).toBe(2);
    expect(summary.incidents.open).toBe(1);
    expect(summary.correctiveActions.overdue).toBe(4);
    expect(summary.notifications.unread).toBe(5);
    expect(prisma.workItem).toBeDefined();
  });

  it('enforces incident status transitions with optimistic version checks', async () => {
    tx.incident.findFirst.mockResolvedValue({
      id: 'incident-a',
      organizationId: 'org-a',
      status: 'open',
      version: 1,
    });
    tx.incident.updateMany.mockResolvedValue({ count: 1 });
    tx.incident.findFirstOrThrow.mockResolvedValue({
      id: 'incident-a',
      status: 'investigating',
      version: 2,
    });

    await service.updateIncidentStatus(tenant, 'incident-a', 'investigating', 1);

    expect(tx.incident.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'incident-a',
          organizationId: 'org-a',
          status: 'open',
          version: 1,
        }),
      }),
    );
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });

  it('does not allow reopening a closed incident through an ordinary status update', async () => {
    tx.incident.findFirst.mockResolvedValue({
      id: 'incident-a',
      organizationId: 'org-a',
      status: 'closed',
      version: 4,
    });

    await expect(
      service.updateIncidentStatus(tenant, 'incident-a', 'investigating', 4),
    ).rejects.toThrow('Unsupported incident status transition');
    expect(tx.incident.updateMany).not.toHaveBeenCalled();
  });


  it('marks only a notification owned by the active membership as read', async () => {
    tx.notification.findFirst.mockResolvedValue({ id: 'notification-a', readAt: null });
    tx.notification.updateMany.mockResolvedValue({ count: 1 });
    tx.notification.findFirstOrThrow.mockResolvedValue({
      id: 'notification-a',
      organizationId: 'org-a',
      recipientMembershipId: 'membership-a',
      readAt: new Date(),
    });

    const result = await service.markNotificationRead(tenant, 'notification-a');

    expect(tx.notification.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'notification-a',
          organizationId: 'org-a',
          recipientMembershipId: 'membership-a',
        },
      }),
    );
    expect(result.recipientMembershipId).toBe('membership-a');
  });


  it('applies tenant-scoped stable pagination to incident lists', async () => {
    await service.listIncidents(tenant, { limit: 20, offset: 40 });
    expect((prisma.incident as { findMany: jest.Mock }).findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-a' },
        orderBy: [{ reportedAt: 'desc' }, { id: 'desc' }],
        take: 20,
        skip: 40,
      }),
    );
  });

  it('applies membership-scoped stable pagination to notification lists', async () => {
    await service.listNotifications(tenant, { unreadOnly: true, limit: 10, offset: 30 });
    expect((prisma.notification as { findMany: jest.Mock }).findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-a', recipientMembershipId: 'membership-a', readAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 10,
        skip: 30,
      }),
    );
  });

  it('applies search filters inside the active tenant for incidents', async () => {
    await service.listIncidents(tenant, { search: 'equipment' });
    expect((prisma.incident as { findMany: jest.Mock }).findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'org-a',
          OR: [
            { reference: { contains: 'equipment', mode: 'insensitive' } },
            { title: { contains: 'equipment', mode: 'insensitive' } },
            { description: { contains: 'equipment', mode: 'insensitive' } },
            { category: { contains: 'equipment', mode: 'insensitive' } },
          ],
        },
      }),
    );
  });

  it('applies search filters inside the active membership for notifications', async () => {
    await service.listNotifications(tenant, { search: 'handover' });
    expect((prisma.notification as { findMany: jest.Mock }).findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'org-a',
          recipientMembershipId: 'membership-a',
          OR: [
            { type: { contains: 'handover', mode: 'insensitive' } },
            { title: { contains: 'handover', mode: 'insensitive' } },
            { body: { contains: 'handover', mode: 'insensitive' } },
          ],
        },
      }),
    );
  });
});