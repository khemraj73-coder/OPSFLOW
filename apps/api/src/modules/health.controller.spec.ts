import { HealthController } from './health.controller';
describe('HealthController', () => {
  it('returns an ok health status', () => {
    const controller = new HealthController();
    expect(controller.check().status).toBe('ok');
    expect(controller.check().service).toBe('opsflow-api');
  });
});
