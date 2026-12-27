import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { AuthService } from './auth.service';

describe('AuthService password hashing', () => {
  const service = new AuthService(
    { get: (_k: string, d?: unknown) => d } as ConfigService,
    {} as PrismaService,
    {} as RedisService,
  );

  it('hashes passwords with unique salts and verifies correctly', () => {
    const h1 = service.hashPassword('MySecretPass123!');
    const h2 = service.hashPassword('MySecretPass123!');
    expect(h1).not.toBe(h2);
    expect(service.verifyPassword('MySecretPass123!', h1)).toBe(true);
    expect(service.verifyPassword('WrongPassword', h1)).toBe(false);
    expect(service.verifyPassword('MySecretPass123!', null)).toBe(false);
  });
});
