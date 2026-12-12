import { GUARDS_METADATA } from '@nestjs/common/constants';
import { TenantContext } from '../auth/auth.types';
import { REQUIRED_PERMISSIONS } from '../auth/permissions.decorator';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { IncidentService } from './incident.service';
import { IncidentController } from './incident.controller';

describe('IncidentController', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'membership-a',
    userId: 'user-a',
    permissionKeys: ['incidents:read', 'incidents:manage', 'notifications:read', 'dashboard:read'],
  };
  const service = {
    createIncident: jest.fn(),
    listIncidents: jest.fn(),
    getIncident: jest.fn(),
    getCorrectiveAction: jest.fn(),
    updateIncidentStatus: jest.fn(),
    createCorrectiveAction: jest.fn(),
    updateCorrectiveActionStatus: jest.fn(),
    listNotifications: jest.fn(),
    markNotificationRead: jest.fn(),
    getDashboardSummary: jest.fn(),
  };
  const controller = new IncidentController(service as unknown as IncidentService);

  beforeEach(() => jest.clearAllMocks());

  it('applies the tenant guard to the controller', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, IncidentController)).toContain(
      TenantAccessGuard,
    );
  });

  it.each([
    ['createIncident', 'incidents:manage'],
    ['listIncidents', 'incidents:read'],
    ['getIncident', 'incidents:read'],
    ['getCorrectiveAction', 'incidents:read'],
    ['updateIncidentStatus', 'incidents:manage'],
    ['createCorrectiveAction', 'incidents:manage'],
    ['updateCorrectiveActionStatus', 'incidents:manage'],
    ['listNotifications', 'notifications:read'],
    ['markNotificationRead', 'notifications:read'],
    ['getDashboardSummary', 'dashboard:read'],
  ] as const)('requires explicit permission for %s', (method, permission) => {
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSIONS, IncidentController.prototype[method]),
    ).toEqual([permission]);
  });

  it('passes trusted tenant context to incident creation', () => {
    controller.createIncident(tenant, {
      title: 'Equipment inspection issue',
      category: 'equipment',
      severity: 'high',
    });
    expect(service.createIncident).toHaveBeenCalledWith(
      tenant,
      expect.objectContaining({ title: 'Equipment inspection issue', severity: 'high' }),
    );
  });

  it('passes trusted tenant context to incident and corrective-action detail reads', () => {
    controller.getIncident(tenant, 'incident-a');
    controller.getCorrectiveAction(tenant, 'action-a');
    expect(service.getIncident).toHaveBeenCalledWith(tenant, 'incident-a');
    expect(service.getCorrectiveAction).toHaveBeenCalledWith(tenant, 'action-a');
  });

  it('rejects invalid severity at the HTTP boundary', () => {
    expect(() =>
      controller.createIncident(tenant, {
        title: 'Incident',
        category: 'operations',
        severity: 'extreme',
      }),
    ).toThrow('severity must be low, medium, high or critical');
  });

  it('validates and forwards incident and notification list pagination', () => {
    controller.listIncidents(tenant, 'open', 'high', '25', '50');
    expect(service.listIncidents).toHaveBeenCalledWith(tenant, {
      status: 'open',
      severity: 'high',
      limit: 25,
      offset: 50,
    });

    controller.listNotifications(tenant, 'true', '10', '30');
    expect(service.listNotifications).toHaveBeenCalledWith(tenant, {
      unreadOnly: true,
      limit: 10,
      offset: 30,
    });
  });

  it.each(['-1', '1.5', '10001', 'invalid'])('rejects invalid list offsets (%s)', (offset) => {
    expect(() => controller.listIncidents(tenant, undefined, undefined, undefined, offset)).toThrow(
      'offset must be an integer between 0 and 10000',
    );
  });

  it('forwards trimmed search queries for incidents and notifications', () => {
    controller.listIncidents(tenant, 'open', 'high', '25', '50', 'equipment fault');
    expect(service.listIncidents).toHaveBeenCalledWith(tenant, expect.objectContaining({ search: 'equipment fault' }));

    controller.listNotifications(tenant, 'true', '10', '30', 'handover');
    expect(service.listNotifications).toHaveBeenCalledWith(tenant, expect.objectContaining({ search: 'handover' }));
  });

  it('rejects overlong incident search queries', () => {
    expect(() => controller.listIncidents(tenant, undefined, undefined, undefined, undefined, 'x'.repeat(101))).toThrow(
      'q must not exceed 100 characters',
    );
  });
});