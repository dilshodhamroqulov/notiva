import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { FastifyRequest } from 'fastify';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SessionUser } from './auth.types';
import { LoginDto, RegisterDto } from './dto/auth.dto';

interface PendingOAuthState {
  redirectUri: string;
  origin: string;
  appCode: string;
}

interface AppAuthResult {
  token: string;
  user: SessionUser;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly sessionTtlSeconds: number;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {
    this.sessionTtlSeconds = Number(this.config.get('SESSION_TTL_SECONDS', 2592000));
  }

  getOAuthConfig() {
    const publicOrigin = String(
      this.config.get('PUBLIC_ORIGIN', 'https://notiva.trqsh.uz'),
    ).replace(/\/$/, '');
    const callbackPath = String(
      this.config.get('GOOGLE_CALLBACK_PATH', '/api/auth/google/callback'),
    ).trim();
    const clientId = String(this.config.get('GOOGLE_CLIENT_ID', '')).trim();
    const clientSecret = String(this.config.get('GOOGLE_CLIENT_SECRET', '')).trim();
    return {
      publicOrigin,
      callbackPath,
      clientId,
      clientSecret,
      configured: Boolean(clientId && clientSecret),
    };
  }

  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `scrypt:${salt}:${derived}`;
  }

  verifyPassword(password: string, storedHash: string | null | undefined): boolean {
    if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  }

  extractToken(req: FastifyRequest): string | null {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) return token;
    }
    const cookies = (req as FastifyRequest & { cookies?: Record<string, string> }).cookies;
    const sid = cookies?.notiva_sid?.trim();
    return sid || null;
  }

  async getSessionUser(token: string | null): Promise<SessionUser | null> {
    if (!token) return null;
    return this.redis.getJson<SessionUser>(`session:${this.hashToken(token)}`);
  }

  async createSession(user: SessionUser): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    await this.redis.setJson(
      `session:${this.hashToken(token)}`,
      user,
      this.sessionTtlSeconds,
    );
    return token;
  }

  async revokeSession(token: string | null): Promise<void> {
    if (!token) return;
    await this.redis.del(`session:${this.hashToken(token)}`);
  }

  async registerWithEmail(dto: RegisterDto): Promise<{ sessionUser: SessionUser; token: string }> {
    const email = dto.email.trim().toLowerCase();
    const name = dto.name.trim();

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({ error: 'email_already_exists', message: 'An account with this email already exists.' });
    }

    const passwordHash = this.hashPassword(dto.password);
    const dbUser = await this.prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        provider: 'email',
      },
    });

    const sessionUser: SessionUser = {
      id: dbUser.id,
      sub: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      picture: dbUser.picture,
      provider: 'email',
      verified: true,
      createdAt: Math.floor(Date.now() / 1000),
    };

    const token = await this.createSession(sessionUser);
    this.logger.log(`[Email Register] ${email}`);
    return { sessionUser, token };
  }

  async loginWithEmail(dto: LoginDto): Promise<{ sessionUser: SessionUser; token: string }> {
    const email = dto.email.trim().toLowerCase();
    const dbUser = await this.prisma.user.findUnique({ where: { email } });
    if (!dbUser || !this.verifyPassword(dto.password, dbUser.passwordHash)) {
      throw new UnauthorizedException({ error: 'invalid_credentials', message: 'Invalid email or password.' });
    }

    const sessionUser: SessionUser = {
      id: dbUser.id,
      sub: dbUser.googleSub || dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      picture: dbUser.picture,
      provider: dbUser.provider || 'email',
      verified: true,
      createdAt: Math.floor(Date.now() / 1000),
    };

    const token = await this.createSession(sessionUser);
    this.logger.log(`[Email Login] ${email}`);
    return { sessionUser, token };
  }

  async createOAuthState(data: PendingOAuthState): Promise<string> {
    const state = crypto.randomBytes(24).toString('hex');
    await this.redis.setJson(`oauth_state:${state}`, data, 600);
    return state;
  }

  async consumeOAuthState(state: string): Promise<PendingOAuthState | null> {
    if (!state) return null;
    const key = `oauth_state:${state}`;
    const saved = await this.redis.getJson<PendingOAuthState>(key);
    if (saved) await this.redis.del(key);
    return saved;
  }

  async storeAppAuthResult(appCode: string, result: AppAuthResult): Promise<void> {
    await this.redis.setJson(`app_auth:${appCode}`, result, 300);
  }

  async consumeAppAuthResult(appCode: string): Promise<AppAuthResult | null> {
    if (!appCode) return null;
    const key = `app_auth:${appCode}`;
    const result = await this.redis.getJson<AppAuthResult>(key);
    if (result) await this.redis.del(key);
    return result;
  }

  async exchangeGoogleCode(
    code: string,
    redirectUri: string,
  ): Promise<{ sessionUser: SessionUser; token: string }> {
    const cfg = this.getOAuthConfig();
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResp.ok) {
      const errText = await tokenResp.text().catch(() => '');
      this.logger.error(`Google token exchange failed: ${tokenResp.status} ${errText}`);
      throw new Error('token_failed');
    }

    const tokenData = (await tokenResp.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new Error('token_failed');
    }

    const profileResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileResp.ok) {
      throw new Error('profile_failed');
    }

    const profile = (await profileResp.json()) as {
      sub?: string;
      email?: string;
      name?: string;
      picture?: string;
    };

    const email = String(profile.email || '').trim().toLowerCase();
    if (!email) throw new Error('profile_failed');

    const sub = String(profile.sub || email);
    const name = String(profile.name || email.split('@')[0]);
    const picture = String(profile.picture || '');

    // Link existing email account if present, otherwise upsert by googleSub
    const byEmail = await this.prisma.user.findUnique({ where: { email } });
    const dbUser = byEmail
      ? await this.prisma.user.update({
          where: { id: byEmail.id },
          data: { googleSub: sub, name: byEmail.name || name, picture: picture || byEmail.picture },
        })
      : await this.prisma.user.upsert({
          where: { googleSub: sub },
          update: { email, name, picture },
          create: { googleSub: sub, email, name, picture, provider: 'google' },
        });

    const sessionUser: SessionUser = {
      id: dbUser.id,
      sub: dbUser.googleSub || dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      picture: dbUser.picture,
      provider: 'google',
      verified: true,
      createdAt: Math.floor(Date.now() / 1000),
    };

    const token = await this.createSession(sessionUser);
    this.logger.log(`[OAuth Login] ${email} (${name})`);
    return { sessionUser, token };
  }
}
