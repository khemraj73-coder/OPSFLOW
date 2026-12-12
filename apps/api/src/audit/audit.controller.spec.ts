import { GUARDS_METADATA } from '@nestjs/common/constants';
import { REQUIRED_PERMISSIONS } from '../auth/permissions.decorator';
import { TenantAccessGuard } from '../auth/tenant-access.guard';
import { TenantContext } from '../auth/auth.types';
import { AuditService } from './audit.service';
import { AuditController } from './audit.controller';

describe('AuditController', () => {
  const tenant: TenantContext = {
    organizationId: 'org-a',
    membershipId: 'membership-a',
    userId: 'user-a',
    permissionKeys: ['audit:read'],
  };
  const audit = { listEvents: jest.fn().mockResolvedValue([]) };
  const controller = new AuditController(audit as unknown as AuditService);

  beforeEach(() => jest.clearAllMocks());

  it('uses the tenant guard and explicit audit read permission', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, AuditController)).toContain(TenantAccessGuard);
    expect(Reflect.getMetadata(REQUIRED_PERMISSIONS, AuditController.prototype.listEvents)).toEqual(['audit:read']);
  });

  it('forwards normalized filters and pagination with trusted tenant context', () => {
    controller.listEvents(tenant, ' handover.submitted ', ' handover ', '25', '50');
    expect(audit.listEvents).toHaveBeenCalledWith(tenant, {
      action: 'handover.submitted',
      targetType: 'handover',
      limit: 25,
      offset: 50,
    });
  });

  it.each(['0', '101', '1.5', '-1', 'invalid'])('rejects invalid limit %s', (value) => {
    expect(() => controller.listEvents(tenant, undefined, undefined, value)).toThrow(
      'limit must be an integer between 1 and 100',
    );
  });

  it.each(['-1', '1.5', '10001', 'invalid'])('rejects invalid offset %s', (value) => {
    expect(() => controller.listEvents(tenant, undefined, undefined, undefined, value)).toThrow(
      'offset must be an integer between 0 and 10000',
    );
  });

  it('rejects overlong filters', () => {
    expect(() => controller.listEvents(tenant, 'x'.repeat(121))).toThrow('action must not exceed 120 characters');
    expect(() => controller.listEvents(tenant, undefined, 'x'.repeat(81))).toThrow('targetType must not exceed 80 characters');
  });
});
