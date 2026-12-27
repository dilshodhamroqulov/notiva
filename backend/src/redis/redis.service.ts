import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private readonly memoryFallback = new Map<string, MemoryEntry>();
  private cleanupTimer: NodeJS.Timeout | null = null;

  async onModuleInit(): Promise<void> {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (redisUrl) {
      try {
        this.client = new Redis(redisUrl, {
          maxRetriesPerRequest: 2,
          enableReadyCheck: true,
          lazyConnect: true,
          retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
        });
        this.client.on('error', (err) => {
          this.logger.warn(`Redis connection warning: ${err.message}`);
        });
        await this.client.connect();
        this.logger.log('Connected to Redis');
      } catch (err) {
        this.logger.warn(
          `Redis unavailable (${(err as Error).message}); using in-memory fallback store`,
        );
        this.client?.disconnect();
        this.client = null;
      }
    } else {
      this.logger.log('REDIS_URL not configured; using in-memory LRU fallback store');
    }

    this.cleanupTimer = setInterval(() => this.evictExpiredMemory(), 60_000);
    this.cleanupTimer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }

  private evictExpiredMemory(): void {
    const now = Date.now();
    for (const [key, entry] of this.memoryFallback.entries()) {
      if (entry.expiresAt !== null && entry.expiresAt <= now) {
        this.memoryFallback.delete(key);
      }
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.client && this.client.status === 'ready') {
      return this.client.get(key);
    }
    const entry = this.memoryFallback.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.memoryFallback.delete(key);
      return null;
    }
    return entry.value;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.client && this.client.status === 'ready') {
      if (ttlSeconds && ttlSeconds > 0) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
      return;
    }
    const expiresAt = ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null;
    this.memoryFallback.set(key, { value, expiresAt });
  }

  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await this.set(key, JSON.stringify(value), ttlSeconds);
  }

  async del(key: string): Promise<void> {
    if (this.client && this.client.status === 'ready') {
      await this.client.del(key);
      return;
    }
    this.memoryFallback.delete(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    if (this.client && this.client.status === 'ready') {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
      return;
    }
    for (const key of this.memoryFallback.keys()) {
      if (key.startsWith(prefix)) {
        this.memoryFallback.delete(key);
      }
    }
  }

  async isHealthy(): Promise<{ ok: boolean; mode: 'redis' | 'memory' }> {
    if (this.client && this.client.status === 'ready') {
      try {
        const res = await this.client.ping();
        return { ok: res === 'PONG', mode: 'redis' };
      } catch {
        return { ok: false, mode: 'redis' };
      }
    }
    return { ok: true, mode: 'memory' };
  }
}
