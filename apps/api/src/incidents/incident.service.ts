import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { TenantContext } from '../auth/auth.types';
import { PrismaService } from '../database/prisma.service';

const INCIDENT_TRANSITIONS: Record<string, string[]> = {
  open: ['investigating', 'action_required', 'closed'],
  investigating: ['action_required', 'resolved', 'closed'],
  action_required: ['investigating', 'resolved', 'closed'],
  resolved: ['investigating', 'closed'],
  closed: [],
};
const CORRECTIVE_ACTION_TRANSITIONS: Record<string, string[]> = {
  open: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

@Injectable()
export class IncidentService {
  constructor(private readonly prisma: PrismaService) {}

  async createIncident(
    tenant: TenantContext,
    input: {
      title: string;
      description?: string;
      category: string;
      severity: string;
      siteId?: string;
      departmentId?: string;
      occurredAt?: Date;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      if (input.siteId) {
        const site = await tx.site.findFirst({
          where: { id: input.siteId, organizationId: tenant.organizationId },
          select: { id: true },
        });
        if (!site) throw new NotFoundException('Site was not found');
      }
      if (input.departmentId) {
        const department = await tx.department.findFirst({
          where: {
            id: input.departmentId,
            organizationId: tenant.organizationId,
            ...(input.siteId ? { siteId: input.siteId } : {}),
          },
          select: { id: true },
        });
        if (!department) throw new NotFoundException('Department was not found');
      }
      const incident = await tx.incident.create({
        data: {
          organizationId: tenant.organizationId,
          reference: `IN-${randomUUID().toUpperCase()}`,
          title: input.title,
          description: input.description,
          category: input.category,
          severity: input.severity,
          siteId: input.siteId,
          departmentId: input.departmentId,
          occurredAt: input.occurredAt,
          reporterMembershipId: tenant.membershipId,
        },
      });
      await this.writeAudit(tx, tenant, 'incident.created', 'incident', incident.id, {
        reference: incident.reference,
        severity: incident.severity,
      });
      return incident;
    });
  }

  async listIncidents(
    tenant: TenantContext,
    filters: { status?: string; severity?: string; limit?: number; offset?: number; search?: string },
  ) {
    return this.prisma.incident.findMany({
      where: {
        organizationId: tenant.organizationId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.severity ? { severity: filters.severity } : {}),
        ...(filters.search ? { OR: [
          { reference: { contains: filters.search, mode: 'insensitive' } },
          { title: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
          { category: { contains: filters.search, mode: 'insensitive' } },
        ] } : {}),
      },
      orderBy: [{ reportedAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(filters.limit ?? 50, 1), 100),
      skip: Math.min(Math.max(filters.offset ?? 0, 0), 10_000),
      include: { correctiveActions: true },
    });
  }

  async getIncident(tenant: TenantContext, incidentId: string) {
    const incident = await this.prisma.incident.findFirst({
      where: { id: incidentId, organizationId: tenant.organizationId },
      include: { correctiveActions: { orderBy: { createdAt: 'asc' } } },
    });
    if (!incident) throw new NotFoundException('Incident was not found');
    return incident;
  }

  async getCorrectiveAction(tenant: TenantContext, actionId: string) {
    const action = await this.prisma.correctiveAction.findFirst({
      where: { id: actionId, organizationId: tenant.organizationId },
      include: {
        incident: {
          select: { id: true, reference: true, title: true, status: true, severity: true },
        },
      },
    });
    if (!action) throw new NotFoundException('Corrective action was not found');
    return action;
  }

  async updateIncidentStatus(
    tenant: TenantContext,
    incidentId: string,
    status: string,
    expectedVersion: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const incident = await tx.incident.findFirst({
        where: { id: incidentId, organizationId: tenant.organizationId },
      });
      if (!incident) throw new NotFoundException('Incident was not found');
      if (incident.version !== expectedVersion) {
        throw new BadRequestException('Incident changed; refresh and retry');
      }
      if (!INCIDENT_TRANSITIONS[incident.status]?.includes(status)) {
        throw new BadRequestException('Unsupported incident status transition');
      }
      const result = await tx.incident.updateMany({
        where: {
          id: incident.id,
          organizationId: tenant.organizationId,
          version: expectedVersion,
          status: incident.status,
        },
        data: { status, version: { increment: 1 } },
      });
      if (result.count !== 1) {
        throw new BadRequestException('Incident changed; refresh and retry');
      }
      const updated = await tx.incident.findFirstOrThrow({
        where: { id: incident.id, organizationId: tenant.organizationId },
      });
      if (incident.reporterMembershipId !== tenant.membershipId) {
        await tx.notification.create({
          data: {
            organizationId: tenant.organizationId,
            recipientMembershipId: incident.reporterMembershipId,
            type: 'incident.status_changed',
            title: 'Incident status updated',
            body: incident.title,
            metadata: { incidentId: incident.id, from: incident.status, to: status },
          },
        });
      }
      await this.writeAudit(tx, tenant, 'incident.status_changed', 'incident', incident.id, {
        from: incident.status,
        to: status,
      });
      return updated;
    });
  }

  async createCorrectiveAction(
    tenant: TenantContext,
    incidentId: string,
    input: {
      ownerMembershipId: string;
      title: string;
      description?: string;
      dueAt?: Date;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const incident = await tx.incident.findFirst({
        where: { id: incidentId, organizationId: tenant.organizationId },
        select: { id: true, reference: true, status: true },
      });
      if (!incident) throw new NotFoundException('Incident was not found');
      if (incident.status === 'closed') {
        throw new BadRequestException('A corrective action cannot be added to a closed incident');
      }
      await this.requireActiveMembership(tx, tenant.organizationId, input.ownerMembershipId);
      const action = await tx.correctiveAction.create({
        data: {
          organizationId: tenant.organizationId,
          incidentId,
          ownerMembershipId: input.ownerMembershipId,
          title: input.title,
          description: input.description,
          dueAt: input.dueAt,
        },
      });
      await tx.notification.create({
        data: {
          organizationId: tenant.organizationId,
          recipientMembershipId: input.ownerMembershipId,
          type: 'corrective_action.assigned',
          title: 'Corrective action assigned',
          body: input.title,
          metadata: { incidentId, correctiveActionId: action.id },
        },
      });
      await this.writeAudit(tx, tenant, 'corrective_action.created', 'corrective_action', action.id, {
        incidentId,
        ownerMembershipId: input.ownerMembershipId,
      });
      return action;
    });
  }

  async updateCorrectiveActionStatus(
    tenant: TenantContext,
    actionId: string,
    status: string,
    expectedVersion: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const action = await tx.correctiveAction.findFirst({
        where: { id: actionId, organizationId: tenant.organizationId },
      });
      if (!action) throw new NotFoundException('Corrective action was not found');
      if (action.version !== expectedVersion) {
        throw new BadRequestException('Corrective action changed; refresh and retry');
      }
      if (!CORRECTIVE_ACTION_TRANSITIONS[action.status]?.includes(status)) {
        throw new BadRequestException('Unsupported corrective action status transition');
      }
      const result = await tx.correctiveAction.updateMany({
        where: {
          id: action.id,
          organizationId: tenant.organizationId,
          version: expectedVersion,
          status: action.status,
        },
        data: {
          status,
          completedAt: status === 'completed' ? new Date() : null,
          version: { increment: 1 },
        },
      });
      if (result.count !== 1) {
        throw new BadRequestException('Corrective action changed; refresh and retry');
      }
      const updated = await tx.correctiveAction.findFirstOrThrow({
        where: { id: action.id, organizationId: tenant.organizationId },
      });
      await this.writeAudit(tx, tenant, 'corrective_action.status_changed', 'corrective_action', action.id, {
        from: action.status,
        to: status,
      });
      return updated;
    });
  }

  async listNotifications(
    tenant: TenantContext,
    filters: { unreadOnly?: boolean; limit?: number; offset?: number; search?: string },
  ) {
    return this.prisma.notification.findMany({
      where: {
        organizationId: tenant.organizationId,
        recipientMembershipId: tenant.membershipId,
        ...(filters.unreadOnly ? { readAt: null } : {}),
        ...(filters.search ? { OR: [
          { type: { contains: filters.search, mode: 'insensitive' } },
          { title: { contains: filters.search, mode: 'insensitive' } },
          { body: { contains: filters.search, mode: 'insensitive' } },
        ] } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(filters.limit ?? 50, 1), 100),
      skip: Math.min(Math.max(filters.offset ?? 0, 0), 10_000),
    });
  }

  async markNotificationRead(tenant: TenantContext, notificationId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const notification = await tx.notification.findFirst({
        where: {
          id: notificationId,
          organizationId: tenant.organizationId,
          recipientMembershipId: tenant.membershipId,
        },
      });
      if (!notification) throw new NotFoundException('Notification was not found');
      if (notification.readAt) return notification;
      await tx.notification.updateMany({
        where: {
          id: notification.id,
          organizationId: tenant.organizationId,
          recipientMembershipId: tenant.membershipId,
          readAt: null,
        },
        data: { readAt: new Date() },
      });
      return tx.notification.findFirstOrThrow({
        where: {
          id: notification.id,
          organizationId: tenant.organizationId,
          recipientMembershipId: tenant.membershipId,
        },
      });
    });
  }

  async getDashboardSummary(tenant: TenantContext) {
    const now = new Date();
    const [
      openWorkItems,
      overdueWorkItems,
      submittedHandovers,
      openIncidents,
      overdueCorrectiveActions,
      unreadNotifications,
    ] = await Promise.all([
      this.prisma.workItem.count({
        where: {
          organizationId: tenant.organizationId,
          status: { in: ['open', 'assigned', 'in_progress', 'blocked', 'ready_for_handover'] },
        },
      }),
      this.prisma.workItem.count({
        where: {
          organizationId: tenant.organizationId,
          dueAt: { lt: now },
          status: { notIn: ['closed', 'cancelled'] },
        },
      }),
      this.prisma.handover.count({
        where: { organizationId: tenant.organizationId, status: 'submitted' },
      }),
      this.prisma.incident.count({
        where: {
          organizationId: tenant.organizationId,
          status: { notIn: ['resolved', 'closed'] },
        },
      }),
      this.prisma.correctiveAction.count({
        where: {
          organizationId: tenant.organizationId,
          dueAt: { lt: now },
          status: { notIn: ['completed', 'cancelled'] },
        },
      }),
      this.prisma.notification.count({
        where: {
          organizationId: tenant.organizationId,
          recipientMembershipId: tenant.membershipId,
          readAt: null,
        },
      }),
    ]);

    return {
      generatedAt: now,
      workItems: { open: openWorkItems, overdue: overdueWorkItems },
      handovers: { awaitingAcknowledgement: submittedHandovers },
      incidents: { open: openIncidents },
      correctiveActions: { overdue: overdueCorrectiveActions },
      notifications: { unread: unreadNotifications },
    };
  }

  private async assertActorMembership(
    tx: Prisma.TransactionClient,
    tenant: TenantContext,
  ): Promise<void> {
    const membership = await tx.membership.findFirst({
      where: {
        id: tenant.membershipId,
        organizationId: tenant.organizationId,
        userId: tenant.userId,
        status: 'active',
        user: { is: { status: 'active' } },
      },
      select: { id: true },
    });
    if (!membership) {
      throw new ForbiddenException('An active organization membership is required');
    }
  }

  private async requireActiveMembership(
    tx: Prisma.TransactionClient,
    organizationId: string,
    membershipId: string,
  ): Promise<void> {
    const membership = await tx.membership.findFirst({
      where: {
        id: membershipId,
        organizationId,
        status: 'active',
        user: { is: { status: 'active' } },
      },
      select: { id: true },
    });
    if (!membership) {
      throw new ForbiddenException('The selected owner must be an active member of this organization');
    }
  }

  private async writeAudit(
    tx: Prisma.TransactionClient,
    tenant: TenantContext,
    action: string,
    targetType: string,
    targetId: string,
    metadata: Prisma.InputJsonObject,
  ): Promise<void> {
    await tx.auditEvent.create({
      data: {
        organizationId: tenant.organizationId,
        actorUserId: tenant.userId,
        action,
        targetType,
        targetId,
        metadata,
      },
    });
  }
}
