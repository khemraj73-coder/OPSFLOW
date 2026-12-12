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

const TASK_TRANSITIONS: Record<string, string[]> = {
  open: ['assigned', 'cancelled'],
  assigned: ['in_progress', 'blocked', 'ready_for_handover', 'cancelled'],
  in_progress: ['blocked', 'ready_for_handover', 'closed'],
  blocked: ['in_progress', 'cancelled'],
  ready_for_handover: ['in_progress', 'closed'],
  closed: [],
  cancelled: [],
};

const ACKNOWLEDGEMENT_STATUSES = new Set([
  'accepted',
  'needs_clarification',
  'not_accepted',
]);

@Injectable()
export class OperationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createWorkItem(
    tenant: TenantContext,
    input: {
      title: string;
      description?: string;
      category?: string;
      priority?: string;
      dueAt?: Date;
      assignedToMembershipId?: string;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      if (input.assignedToMembershipId) {
        await this.requireActiveMembership(tx, tenant.organizationId, input.assignedToMembershipId);
      }
      const item = await tx.workItem.create({
        data: {
          organizationId: tenant.organizationId,
          reference: `WI-${randomUUID().toUpperCase()}`,
          title: input.title,
          description: input.description,
          category: input.category,
          priority: input.priority ?? 'normal',
          dueAt: input.dueAt,
          createdByMembershipId: tenant.membershipId,
          assignedToMembershipId: input.assignedToMembershipId,
          status: input.assignedToMembershipId ? 'assigned' : 'open',
        },
      });
      if (input.assignedToMembershipId && input.assignedToMembershipId !== tenant.membershipId) {
        await tx.notification.create({
          data: {
            organizationId: tenant.organizationId,
            recipientMembershipId: input.assignedToMembershipId,
            type: 'work_item.assigned',
            title: 'Work item assigned',
            body: item.title,
            metadata: { workItemId: item.id, reference: item.reference },
          },
        });
      }
      await tx.workItemActivity.create({
        data: {
          organizationId: tenant.organizationId,
          workItemId: item.id,
          actorMembershipId: tenant.membershipId,
          action: 'work_item.created',
          metadata: { status: item.status },
        },
      });
      await this.writeAudit(tx, tenant, 'work_item.created', 'work_item', item.id, {
        reference: item.reference,
      });
      return item;
    });
  }

  async listWorkItems(
    tenant: TenantContext,
    filters: { status?: string; assignedToMembershipId?: string; limit?: number; offset?: number; search?: string },
  ) {
    return this.prisma.workItem.findMany({
      where: {
        organizationId: tenant.organizationId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.assignedToMembershipId
          ? { assignedToMembershipId: filters.assignedToMembershipId }
          : {}),
        ...(filters.search
          ? {
              OR: [
                { reference: { contains: filters.search, mode: 'insensitive' } },
                { title: { contains: filters.search, mode: 'insensitive' } },
                { description: { contains: filters.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
      take: Math.min(Math.max(filters.limit ?? 50, 1), 100),
      skip: Math.min(Math.max(filters.offset ?? 0, 0), 10_000),
      select: {
        id: true,
        reference: true,
        title: true,
        description: true,
        category: true,
        priority: true,
        status: true,
        createdByMembershipId: true,
        assignedToMembershipId: true,
        dueAt: true,
        version: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }



  async getWorkItem(tenant: TenantContext, workItemId: string) {
    const item = await this.prisma.workItem.findFirst({
      where: { id: workItemId, organizationId: tenant.organizationId },
      include: {
        comments: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          select: {
            id: true,
            authorMembershipId: true,
            body: true,
            createdAt: true,
          },
        },
        activities: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          select: {
            id: true,
            actorMembershipId: true,
            action: true,
            metadata: true,
            createdAt: true,
          },
        },
      },
    });
    if (!item) throw new NotFoundException('Work item was not found');
    return item;
  }

  async assignWorkItem(
    tenant: TenantContext,
    workItemId: string,
    assignedToMembershipId: string,
    expectedVersion: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      await this.requireActiveMembership(tx, tenant.organizationId, assignedToMembershipId);
      const item = await tx.workItem.findFirst({
        where: { id: workItemId, organizationId: tenant.organizationId },
      });
      if (!item) throw new NotFoundException('Work item was not found');
      if (item.version !== expectedVersion) {
        throw new BadRequestException('Work item changed; refresh and retry');
      }
      if (['closed', 'cancelled'].includes(item.status)) {
        throw new BadRequestException('A closed or cancelled work item cannot be assigned');
      }
      const updateResult = await tx.workItem.updateMany({
        where: {
          id: item.id,
          organizationId: tenant.organizationId,
          version: expectedVersion,
          status: item.status,
        },
        data: {
          assignedToMembershipId,
          status: item.status === 'open' ? 'assigned' : item.status,
          version: { increment: 1 },
        },
      });
      if (updateResult.count !== 1) {
        throw new BadRequestException('Work item changed; refresh and retry');
      }
      const updated = await tx.workItem.findFirstOrThrow({
        where: { id: item.id, organizationId: tenant.organizationId },
      });
      if (assignedToMembershipId !== tenant.membershipId) {
        await tx.notification.create({
          data: {
            organizationId: tenant.organizationId,
            recipientMembershipId: assignedToMembershipId,
            type: 'work_item.assigned',
            title: 'Work item assigned',
            body: item.title,
            metadata: { workItemId: item.id, reference: item.reference },
          },
        });
      }
      await tx.workItemActivity.create({
        data: {
          organizationId: tenant.organizationId,
          workItemId: item.id,
          actorMembershipId: tenant.membershipId,
          action: 'work_item.assigned',
          metadata: { from: item.assignedToMembershipId, to: assignedToMembershipId },
        },
      });
      await this.writeAudit(tx, tenant, 'work_item.assigned', 'work_item', item.id, {
        from: item.assignedToMembershipId,
        to: assignedToMembershipId,
      });
      return updated;
    });
  }

  async transitionWorkItem(
    tenant: TenantContext,
    workItemId: string,
    nextStatus: string,
    expectedVersion: number,
    reason?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const item = await tx.workItem.findFirst({
        where: { id: workItemId, organizationId: tenant.organizationId },
      });
      if (!item) throw new NotFoundException('Work item was not found');
      if (item.version !== expectedVersion) {
        throw new BadRequestException('Work item changed; refresh and retry');
      }
      if (!TASK_TRANSITIONS[item.status]?.includes(nextStatus)) {
        throw new BadRequestException('Unsupported work item status transition');
      }
      if (nextStatus === 'blocked' && !reason?.trim()) {
        throw new BadRequestException('A reason is required when blocking a work item');
      }
      if (nextStatus === 'assigned' && !item.assignedToMembershipId) {
        throw new BadRequestException('Assign an owner before moving the item to assigned');
      }

      const updateResult = await tx.workItem.updateMany({
        where: {
          id: item.id,
          organizationId: tenant.organizationId,
          version: expectedVersion,
          status: item.status,
        },
        data: { status: nextStatus, version: { increment: 1 } },
      });
      if (updateResult.count !== 1) {
        throw new BadRequestException('Work item changed; refresh and retry');
      }
      const updated = await tx.workItem.findFirstOrThrow({
        where: { id: item.id, organizationId: tenant.organizationId },
      });
      await tx.workItemActivity.create({
        data: {
          organizationId: tenant.organizationId,
          workItemId: item.id,
          actorMembershipId: tenant.membershipId,
          action: 'work_item.status_changed',
          metadata: { from: item.status, to: nextStatus, ...(reason ? { reason } : {}) },
        },
      });
      await this.writeAudit(tx, tenant, 'work_item.status_changed', 'work_item', item.id, {
        from: item.status,
        to: nextStatus,
        ...(reason ? { reason } : {}),
      });
      return updated;
    });
  }

  async addWorkItemComment(
    tenant: TenantContext,
    workItemId: string,
    body: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const item = await tx.workItem.findFirst({
        where: { id: workItemId, organizationId: tenant.organizationId },
        select: { id: true },
      });
      if (!item) throw new NotFoundException('Work item was not found');
      const comment = await tx.workItemComment.create({
        data: {
          organizationId: tenant.organizationId,
          workItemId,
          authorMembershipId: tenant.membershipId,
          body,
        },
      });
      await tx.workItemActivity.create({
        data: {
          organizationId: tenant.organizationId,
          workItemId,
          actorMembershipId: tenant.membershipId,
          action: 'work_item.comment_added',
          metadata: { commentId: comment.id },
        },
      });
      await this.writeAudit(tx, tenant, 'work_item.comment_added', 'work_item', workItemId, {
        commentId: comment.id,
      });
      return comment;
    });
  }

  async createHandover(
    tenant: TenantContext,
    input: { title: string; summary?: string; incomingMembershipId: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      await this.requireActiveMembership(tx, tenant.organizationId, input.incomingMembershipId);
      const handover = await tx.handover.create({
        data: {
          organizationId: tenant.organizationId,
          reference: `HO-${randomUUID().toUpperCase()}`,
          title: input.title,
          summary: input.summary,
          outgoingMembershipId: tenant.membershipId,
          incomingMembershipId: input.incomingMembershipId,
        },
      });
      await this.writeAudit(tx, tenant, 'handover.created', 'handover', handover.id, {
        reference: handover.reference,
      });
      return handover;
    });
  }

  async createHandoverAmendment(
    tenant: TenantContext,
    handoverId: string,
    reason: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const original = await tx.handover.findFirst({
        where: {
          id: handoverId,
          organizationId: tenant.organizationId,
          outgoingMembershipId: tenant.membershipId,
        },
        include: { items: { orderBy: { createdAt: 'asc' } } },
      });
      if (!original) throw new NotFoundException('Handover was not found');
      if (!['submitted', 'acknowledged'].includes(original.status)) {
        throw new BadRequestException('Only a submitted or acknowledged handover can be amended');
      }
      if (!original.incomingMembershipId) {
        throw new BadRequestException('An incoming owner is required before an amendment can be created');
      }
      const normalizedReason = reason.trim();
      if (!normalizedReason || normalizedReason.length > 2_000) {
        throw new BadRequestException('An amendment reason of 1 to 2000 characters is required');
      }
      await this.requireActiveMembership(tx, tenant.organizationId, original.incomingMembershipId);

      const amendment = await tx.handover.create({
        data: {
          organizationId: tenant.organizationId,
          reference: `HO-${randomUUID().toUpperCase()}`,
          title: original.title,
          summary: original.summary,
          outgoingMembershipId: original.outgoingMembershipId,
          incomingMembershipId: original.incomingMembershipId,
          parentHandoverId: original.id,
          amendmentReason: normalizedReason,
        },
      });
      const copiedItems = [];
      for (const item of original.items) {
        const copied = await tx.handoverItem.create({
          data: {
            organizationId: tenant.organizationId,
            handoverId: amendment.id,
            workItemId: item.workItemId,
            ownerMembershipId: item.ownerMembershipId,
            titleSnapshot: item.titleSnapshot,
            statusSnapshot: item.statusSnapshot,
            prioritySnapshot: item.prioritySnapshot,
            exceptionDescription: item.exceptionDescription,
          },
        });
        copiedItems.push(copied);
      }
      await this.recordHandoverRevision(tx, tenant, amendment.id, 'amendment_created', {
        reference: amendment.reference,
        title: amendment.title,
        summary: amendment.summary,
        outgoingMembershipId: amendment.outgoingMembershipId,
        incomingMembershipId: amendment.incomingMembershipId,
        parentHandoverId: original.id,
        amendmentReason: normalizedReason,
        status: amendment.status,
        items: copiedItems.map((item) => ({
          id: item.id,
          workItemId: item.workItemId,
          ownerMembershipId: item.ownerMembershipId,
          titleSnapshot: item.titleSnapshot,
          statusSnapshot: item.statusSnapshot,
          prioritySnapshot: item.prioritySnapshot,
          exceptionDescription: item.exceptionDescription,
          acknowledgementStatus: item.acknowledgementStatus,
        })),
      });
      await tx.notification.create({
        data: {
          organizationId: tenant.organizationId,
          recipientMembershipId: original.incomingMembershipId,
          type: 'handover.amendment_requested',
          title: 'Handover amendment requested',
          body: amendment.title,
          metadata: {
            handoverId: amendment.id,
            parentHandoverId: original.id,
            reference: amendment.reference,
            reason: normalizedReason,
          },
        },
      });
      await this.writeAudit(tx, tenant, 'handover.amendment_created', 'handover', amendment.id, {
        parentHandoverId: original.id,
        reason: normalizedReason,
        copiedItemCount: copiedItems.length,
      });
      return { ...amendment, items: copiedItems };
    });
  }

  async addHandoverItem(
    tenant: TenantContext,
    handoverId: string,
    input: { workItemId: string; ownerMembershipId: string; exceptionDescription?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      await this.requireActiveMembership(tx, tenant.organizationId, input.ownerMembershipId);
      const handover = await tx.handover.findFirst({
        where: { id: handoverId, organizationId: tenant.organizationId },
        select: { id: true, status: true, version: true },
      });
      if (!handover) throw new NotFoundException('Handover was not found');
      if (handover.status !== 'draft') {
        throw new BadRequestException('Items can only be added to a draft handover');
      }
      const lockResult = await tx.handover.updateMany({
        where: {
          id: handover.id,
          organizationId: tenant.organizationId,
          status: 'draft',
          version: handover.version,
        },
        data: { version: { increment: 1 } },
      });
      if (lockResult.count !== 1) {
        throw new BadRequestException('Handover changed; refresh and retry');
      }
      const workItem = await tx.workItem.findFirst({
        where: { id: input.workItemId, organizationId: tenant.organizationId },
        select: { id: true, title: true, status: true, priority: true },
      });
      if (!workItem) throw new NotFoundException('Work item was not found');
      if (workItem.status === 'blocked' && !input.exceptionDescription?.trim()) {
        throw new BadRequestException('A blocker description is required for blocked work items');
      }
      const item = await tx.handoverItem.create({
        data: {
          organizationId: tenant.organizationId,
          handoverId,
          workItemId: workItem.id,
          ownerMembershipId: input.ownerMembershipId,
          titleSnapshot: workItem.title,
          statusSnapshot: workItem.status,
          prioritySnapshot: workItem.priority,
          exceptionDescription: input.exceptionDescription,
        },
      });
      await this.writeAudit(tx, tenant, 'handover.item_added', 'handover', handoverId, {
        handoverItemId: item.id,
        workItemId: workItem.id,
      });
      return item;
    });
  }

  async submitHandover(tenant: TenantContext, handoverId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const handover = await tx.handover.findFirst({
        where: {
          id: handoverId,
          organizationId: tenant.organizationId,
          outgoingMembershipId: tenant.membershipId,
        },
        include: { items: true },
      });
      if (!handover) throw new NotFoundException('Handover was not found');
      if (handover.status !== 'draft') {
        throw new BadRequestException('Only a draft handover can be submitted');
      }
      if (handover.items.length === 0) {
        throw new BadRequestException('A handover must contain at least one item');
      }
      const submitResult = await tx.handover.updateMany({
        where: {
          id: handover.id,
          organizationId: tenant.organizationId,
          status: 'draft',
          version: handover.version,
        },
        data: { status: 'submitted', submittedAt: new Date(), version: { increment: 1 } },
      });
      if (submitResult.count !== 1) {
        throw new BadRequestException('Handover changed; refresh and retry');
      }
      const submitted = await tx.handover.findFirstOrThrow({
        where: { id: handover.id, organizationId: tenant.organizationId },
        include: { items: true },
      });
      await this.recordHandoverRevision(tx, tenant, submitted.id, 'submitted', {
        reference: submitted.reference,
        title: submitted.title,
        summary: submitted.summary,
        outgoingMembershipId: submitted.outgoingMembershipId,
        incomingMembershipId: submitted.incomingMembershipId,
        status: submitted.status,
        submittedAt: submitted.submittedAt?.toISOString() ?? null,
        items: submitted.items.map((item) => ({
          id: item.id,
          workItemId: item.workItemId,
          ownerMembershipId: item.ownerMembershipId,
          titleSnapshot: item.titleSnapshot,
          statusSnapshot: item.statusSnapshot,
          prioritySnapshot: item.prioritySnapshot,
          exceptionDescription: item.exceptionDescription,
          acknowledgementStatus: item.acknowledgementStatus,
          incomingNote: item.incomingNote,
          acknowledgedAt: item.acknowledgedAt?.toISOString() ?? null,
        })),
      });
      if (handover.incomingMembershipId && handover.incomingMembershipId !== tenant.membershipId) {
        await tx.notification.create({
          data: {
            organizationId: tenant.organizationId,
            recipientMembershipId: handover.incomingMembershipId,
            type: 'handover.acknowledgement_requested',
            title: 'Handover awaiting acknowledgement',
            body: handover.title,
            metadata: { handoverId: handover.id, reference: handover.reference },
          },
        });
      }
      await this.writeAudit(tx, tenant, 'handover.submitted', 'handover', handover.id, {
        itemCount: handover.items.length,
      });
      return submitted;
    });
  }

  async acknowledgeHandover(
    tenant: TenantContext,
    handoverId: string,
    acknowledgements: Array<{ itemId: string; status: string; note?: string }>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertActorMembership(tx, tenant);
      const handover = await tx.handover.findFirst({
        where: {
          id: handoverId,
          organizationId: tenant.organizationId,
          incomingMembershipId: tenant.membershipId,
        },
        include: { items: { select: { id: true } } },
      });
      if (!handover) throw new NotFoundException('Handover was not found for this incoming member');
      if (handover.status !== 'submitted') {
        throw new BadRequestException('Only a submitted handover can be acknowledged');
      }
      const expectedIds = new Set(handover.items.map((item) => item.id));
      if (
        acknowledgements.length !== expectedIds.size ||
        new Set(acknowledgements.map((item) => item.itemId)).size !== expectedIds.size ||
        acknowledgements.some(
          (item) => !expectedIds.has(item.itemId) || !ACKNOWLEDGEMENT_STATUSES.has(item.status),
        )
      ) {
        throw new BadRequestException('Provide exactly one valid acknowledgement for every handover item');
      }

      const acknowledgementResult = await tx.handover.updateMany({
        where: {
          id: handover.id,
          organizationId: tenant.organizationId,
          status: 'submitted',
          incomingMembershipId: tenant.membershipId,
          version: handover.version,
        },
        data: { status: 'acknowledged', acknowledgedAt: new Date(), version: { increment: 1 } },
      });
      if (acknowledgementResult.count !== 1) {
        throw new BadRequestException('Handover changed; refresh and retry');
      }

      for (const acknowledgement of acknowledgements) {
        await tx.handoverItem.update({
          where: { id: acknowledgement.itemId },
          data: {
            acknowledgementStatus: acknowledgement.status,
            incomingNote: acknowledgement.note,
            acknowledgedAt: new Date(),
          },
        });
      }
      const acknowledged = await tx.handover.findFirstOrThrow({
        where: { id: handover.id, organizationId: tenant.organizationId },
        include: { items: true },
      });
      await this.recordHandoverRevision(tx, tenant, acknowledged.id, 'acknowledged', {
        reference: acknowledged.reference,
        title: acknowledged.title,
        summary: acknowledged.summary,
        outgoingMembershipId: acknowledged.outgoingMembershipId,
        incomingMembershipId: acknowledged.incomingMembershipId,
        status: acknowledged.status,
        submittedAt: acknowledged.submittedAt?.toISOString() ?? null,
        acknowledgedAt: acknowledged.acknowledgedAt?.toISOString() ?? null,
        items: acknowledged.items.map((item) => ({
          id: item.id,
          workItemId: item.workItemId,
          ownerMembershipId: item.ownerMembershipId,
          titleSnapshot: item.titleSnapshot,
          statusSnapshot: item.statusSnapshot,
          prioritySnapshot: item.prioritySnapshot,
          exceptionDescription: item.exceptionDescription,
          acknowledgementStatus: item.acknowledgementStatus,
          incomingNote: item.incomingNote,
          acknowledgedAt: item.acknowledgedAt?.toISOString() ?? null,
        })),
      });
      if (handover.outgoingMembershipId !== tenant.membershipId) {
        await tx.notification.create({
          data: {
            organizationId: tenant.organizationId,
            recipientMembershipId: handover.outgoingMembershipId,
            type: 'handover.acknowledged',
            title: 'Handover acknowledged',
            body: handover.title,
            metadata: { handoverId: handover.id, reference: handover.reference },
          },
        });
      }
      await this.writeAudit(tx, tenant, 'handover.acknowledged', 'handover', handover.id, {
        itemCount: acknowledgements.length,
      });
      return acknowledged;
    });
  }


  async getHandover(tenant: TenantContext, handoverId: string) {
    const handover = await this.prisma.handover.findFirst({
      where: { id: handoverId, organizationId: tenant.organizationId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
        },
        revisions: { orderBy: { revisionNumber: 'asc' } },
        parentHandover: { select: { id: true, reference: true, status: true } },
        amendments: {
          select: { id: true, reference: true, status: true, amendmentReason: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!handover) throw new NotFoundException('Handover was not found');
    return handover;
  }

  async listHandovers(tenant: TenantContext, status?: string, limit = 100, offset = 0, search?: string) {
    return this.prisma.handover.findMany({
      where: {
        organizationId: tenant.organizationId,
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { reference: { contains: search, mode: 'insensitive' } },
                { title: { contains: search, mode: 'insensitive' } },
                { summary: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(limit, 1), 100),
      skip: Math.min(Math.max(offset, 0), 10_000),
      include: { items: true },
    });
  }


  private async recordHandoverRevision(
    tx: Prisma.TransactionClient,
    tenant: TenantContext,
    handoverId: string,
    eventType: string,
    snapshot: Prisma.InputJsonObject,
  ): Promise<void> {
    const latest = await tx.handoverRevision.aggregate({
      where: { organizationId: tenant.organizationId, handoverId },
      _max: { revisionNumber: true },
    });
    await tx.handoverRevision.create({
      data: {
        organizationId: tenant.organizationId,
        handoverId,
        revisionNumber: (latest._max.revisionNumber ?? 0) + 1,
        eventType,
        snapshot,
        actorMembershipId: tenant.membershipId,
      },
    });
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
