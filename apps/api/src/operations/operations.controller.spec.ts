import { GUARDS_METADATA } from '@nestjs/common/constants';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { REQUIRED_PERMISSIONS } from '../auth/permissions.decorator';
import { TenantContext } from '../auth/auth.types';
import { OperationsService } from './operations.service';
import { OperationsController } from './operations.controller';

describe('OperationsController', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'membership-a',
    userId: 'user-a',
    permissionKeys: ['tasks:read', 'tasks:manage', 'handover:read', 'handover:manage'],
  };
  const operations = {
    createWorkItem: jest.fn(),
    listWorkItems: jest.fn(),
    getWorkItem: jest.fn(),
    assignWorkItem: jest.fn(),
    transitionWorkItem: jest.fn(),
    addWorkItemComment: jest.fn(),
    createHandover: jest.fn(),
    listHandovers: jest.fn(),
    getHandover: jest.fn(),
    addHandoverItem: jest.fn(),
    submitHandover: jest.fn(),
    acknowledgeHandover: jest.fn(),
  };
  const controller = new OperationsController(operations as unknown as OperationsService);

  beforeEach(() => jest.clearAllMocks());

  it('applies tenant authorization at controller level', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, OperationsController)).toContain(
      TenantAccessGuard,
    );
  });

  it.each([
    ['createWorkItem', 'tasks:manage'],
    ['listWorkItems', 'tasks:read'],
    ['getWorkItem', 'tasks:read'],
    ['assignWorkItem', 'tasks:manage'],
    ['transitionWorkItem', 'tasks:manage'],
    ['addWorkItemComment', 'tasks:manage'],
    ['createHandover', 'handover:manage'],
    ['listHandovers', 'handover:read'],
    ['getHandover', 'handover:read'],
    ['addHandoverItem', 'handover:manage'],
    ['submitHandover', 'handover:manage'],
    ['acknowledgeHandover', 'handover:manage'],
  ] as const)('requires the explicit permission for %s', (method, permission) => {
    const handler = OperationsController.prototype[method];
    expect(Reflect.getMetadata(REQUIRED_PERMISSIONS, handler)).toEqual([permission]);
  });

  it('passes trusted tenant context to work item creation', () => {
    controller.createWorkItem(tenant, { title: 'Inspect equipment', priority: 'high' });
    expect(operations.createWorkItem).toHaveBeenCalledWith(
      tenant,
      expect.objectContaining({ title: 'Inspect equipment', priority: 'high' }),
    );
  });

  it('requires a provisioned incoming member for handover creation', () => {
    expect(() => controller.createHandover(tenant, { title: 'Shift handover' })).toThrow(
      'incomingMembershipId',
    );
  });

  it('validates and forwards task and handover list pagination', () => {
    controller.listWorkItems(tenant, undefined, undefined, '25', '50');
    expect(operations.listWorkItems).toHaveBeenCalledWith(tenant, {
      status: undefined,
      assignedToMembershipId: undefined,
      limit: 25,
      offset: 50,
    });

    controller.listHandovers(tenant, 'submitted', '40', '80');
    expect(operations.listHandovers).toHaveBeenCalledWith(tenant, 'submitted', 40, 80, undefined);
  });

  it.each(['-1', '1.5', '10001', 'invalid'])('rejects invalid list offsets (%s)', (offset) => {
    expect(() => controller.listWorkItems(tenant, undefined, undefined, undefined, offset)).toThrow(
      'offset must be an integer between 0 and 10000',
    );
  });

  it('forwards trimmed search queries for tasks and handovers', () => {
    controller.listWorkItems(tenant, undefined, undefined, '25', '50', ' pump inspection ');
    expect(operations.listWorkItems).toHaveBeenCalledWith(tenant, expect.objectContaining({ search: 'pump inspection' }));

    controller.listHandovers(tenant, 'submitted', '40', '80', 'night shift');
    expect(operations.listHandovers).toHaveBeenCalledWith(tenant, 'submitted', 40, 80, 'night shift');
  });

  it('rejects overlong task search queries', () => {
    expect(() => controller.listWorkItems(tenant, undefined, undefined, undefined, undefined, 'x'.repeat(101))).toThrow(
      'q must not exceed 100 characters',
    );
  });
});