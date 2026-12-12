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
});
