import { RedisService } from './redis.service';

describe('RedisService (memory fallback)', () => {
  let service: RedisService;

  beforeEach(async () => {
    delete process.env.REDIS_URL;
    service = new RedisService();
    await service.onModuleInit();
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it('stores, reads, and deletes JSON values with prefix invalidation', async () => {
    await service.setJson('analytics:u1:2026-12', { overallPct: 85 }, 60);
    await service.setJson('analytics:u1:2026-11', { overallPct: 72 }, 60);
    await service.setJson('session:abc', { id: 'u1' }, 60);

    expect(await service.getJson('analytics:u1:2026-12')).toEqual({ overallPct: 85 });

    await service.delByPrefix('analytics:u1:');

    expect(await service.getJson('analytics:u1:2026-12')).toBeNull();
    expect(await service.getJson('analytics:u1:2026-11')).toBeNull();
    expect(await service.getJson('session:abc')).toEqual({ id: 'u1' });
  });
});
