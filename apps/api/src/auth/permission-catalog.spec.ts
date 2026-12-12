import { PERMISSION_CATALOG } from './permission-catalog';

describe('PERMISSION_CATALOG', () => {
  it('contains every permission required by the initial operations APIs', () => {
    const keys = new Set(PERMISSION_CATALOG.map((permission) => permission.key));
    for (const key of [
      'tasks:read',
      'tasks:manage',
      'handover:read',
      'handover:manage',
      'incidents:read',
      'incidents:manage',
      'notifications:read',
      'dashboard:read',
      'audit:read',
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });
});
