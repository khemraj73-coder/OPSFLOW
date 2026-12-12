import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const prisma = {
    checkConnection: jest.fn<Promise<void>, []>(),
  } as unknown as PrismaService;

  let controller: HealthController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new HealthController(prisma);
  });

  it('returns an ok liveness status without requiring the database', () => {
    const result = controller.check();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('opsflow-api');
    expect(prisma.checkConnection).not.toHaveBeenCalled();
  });

  it('reports ready when PostgreSQL is reachable', async () => {
    prisma.checkConnection = jest.fn().mockResolvedValue(undefined);
    const result = await controller.readiness();
    expect(result.status).toBe('ready');
    expect(result.dependencies.database).toBe('connected');
  });

  it('returns service unavailable when PostgreSQL is unreachable', async () => {
    prisma.checkConnection = jest.fn().mockRejectedValue(new Error('connection refused'));
    await expect(controller.readiness()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
