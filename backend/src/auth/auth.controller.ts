import { Body, Controller, Get, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { FastifyReply, FastifyRequest } from 'fastify';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@ApiTags('auth')
@Controller('api')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private resolveOrigin(req: FastifyRequest): string {
    const cfg = this.authService.getOAuthConfig();
    const fwdHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
    const host = fwdHost || String(req.headers.host || '').trim();
    const lowerHost = host.toLowerCase();

    if (lowerHost === 'notiva.trqsh.uz' || lowerHost.endsWith('.trqsh.uz')) {
      return `https://${host}`;
    }
    if (lowerHost.startsWith('localhost') || lowerHost.startsWith('127.0.0.1')) {
      return `http://${host}`;
    }
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    if (proto === 'https' && host) return `https://${host}`;
    if (host) return `http://${host}`;
    return cfg.publicOrigin;
  }

  private sendRedirect(reply: FastifyReply, url: string) {
    return reply.status(302).header('Location', url).send();
  }

  private setSessionCookie(reply: FastifyReply, token: string, isHttps: boolean) {
    reply.setCookie('notiva_sid', token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 2592000,
      secure: isHttps,
    });
  }

  @Get('auth/me')
  @ApiOperation({ summary: 'Check current authentication & OAuth configuration status' })
  async me(@Req() req: FastifyRequest) {
    const cfg = this.authService.getOAuthConfig();
    const token = this.authService.extractToken(req);
    const user = await this.authService.getSessionUser(token);
    return {
      configured: cfg.configured,
      publicOrigin: cfg.publicOrigin,
      callbackUrl: `${cfg.publicOrigin}${cfg.callbackPath}`,
      authenticated: user !== null,
      user,
    };
  }

  @Post('auth/register')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new user with email and password' })
  async register(
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
    @Body() dto: RegisterDto,
  ) {
    const { sessionUser, token } = await this.authService.registerWithEmail(dto);
    const isHttps = this.resolveOrigin(req).startsWith('https://');
    this.setSessionCookie(reply, token, isHttps);
    return reply.status(201).send({ ok: true, user: sessionUser });
  }

  @Post('auth/login')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Authenticate an existing user with email and password' })
  async login(
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
    @Body() dto: LoginDto,
  ) {
    const { sessionUser, token } = await this.authService.loginWithEmail(dto);
    const isHttps = this.resolveOrigin(req).startsWith('https://');
    this.setSessionCookie(reply, token, isHttps);
    return reply.status(200).send({ ok: true, user: sessionUser });
  }

  @Get('app/auth/poll')
  @ApiOperation({ summary: 'Poll for native app OAuth completion token' })
  async pollAppAuth(@Query('code') appCode = '') {
    const result = await this.authService.consumeAppAuthResult(appCode.trim());
    if (result) {
      return { ready: true, token: result.token, user: result.user };
    }
    return { ready: false };
  }

  @Get('auth/google')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Initiate Google OAuth 2.0 Authorization Code flow' })
  async googleLogin(
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
    @Query('app_code') appCode = '',
  ) {
    const cfg = this.authService.getOAuthConfig();
    if (!cfg.configured) {
      return this.sendRedirect(reply, '/login?auth_error=not_configured');
    }

    const origin = this.resolveOrigin(req);
    const isHttps = origin.startsWith('https://');
    const redirectUri = `${origin}${cfg.callbackPath}`;
    const state = await this.authService.createOAuthState({
      redirectUri,
      origin: redirectUri.startsWith('https://') ? cfg.publicOrigin : origin,
      appCode: appCode.trim().slice(0, 64),
    });

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
      access_type: 'online',
    });

    reply.setCookie('notiva_oauth_state', state, {
      path: cfg.callbackPath,
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 600,
      secure: isHttps,
    });

    return this.sendRedirect(
      reply,
      `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    );
  }

  @Get('auth/google/callback')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Handle Google OAuth 2.0 callback' })
  async googleCallback(
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
    @Query('code') code = '',
    @Query('state') state = '',
    @Query('error') error = '',
  ) {
    const cfg = this.authService.getOAuthConfig();
    if (error) return this.sendRedirect(reply, '/login?auth_error=cancelled');
    if (!cfg.configured) return this.sendRedirect(reply, '/login?auth_error=not_configured');

    const cookies = (req as FastifyRequest & { cookies?: Record<string, string> }).cookies || {};
    const cookieState = cookies.notiva_oauth_state || '';
    const saved = await this.authService.consumeOAuthState(state);

    if (!code || !saved || (cookieState && cookieState !== state)) {
      return this.sendRedirect(reply, '/login?auth_error=invalid_state');
    }

    try {
      const { sessionUser, token } = await this.authService.exchangeGoogleCode(
        code,
        saved.redirectUri,
      );

      const isHttps = saved.origin.startsWith('https://');
      this.setSessionCookie(reply, token, isHttps);
      reply.clearCookie('notiva_oauth_state', {
        path: cfg.callbackPath,
        httpOnly: true,
        sameSite: 'lax',
        secure: isHttps,
      });

      if (saved.appCode) {
        await this.authService.storeAppAuthResult(saved.appCode, { token, user: sessionUser });
        const deepLink = `notiva://auth?token=${encodeURIComponent(token)}`;
        const htmlPage = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Notiva</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090C;color:#F4F4F7;font-family:system-ui,sans-serif;padding:20px}.card{max-width:420px;width:100%;background:#121216;border:1.5px solid rgba(255,255,255,.12);border-radius:16px;padding:28px;text-align:center}.badge{display:inline-block;background:#B8EF43;color:#102A43;font-weight:800;font-size:12px;padding:4px 12px;border-radius:999px;margin-bottom:14px}.btn{display:inline-block;background:#D92B6B;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;font-size:14px}</style></head><body><div class="card"><span class="badge">NOTIVA</span><h1>Xush kelibsiz, ${escapeHtml(sessionUser.name)}!</h1><p>Google hisobingiz muvaffaqiyatli ulandi.</p><a class="btn" href="${deepLink}">Notiva ilovasini ochish</a></div><script>setTimeout(function(){window.location.href='${deepLink}'},250);</script></body></html>`;
        return reply.type('text/html; charset=utf-8').send(htmlPage);
      }

      return this.sendRedirect(reply, '/app');
    } catch {
      return this.sendRedirect(reply, '/login?auth_error=oauth_failed');
    }
  }

  @Post('auth/logout')
  @ApiOperation({ summary: 'Revoke session and clear cookie' })
  async logout(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    const token = this.authService.extractToken(req);
    await this.authService.revokeSession(token);
    const isHttps = this.resolveOrigin(req).startsWith('https://');
    reply.clearCookie('notiva_sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
    });
    return reply.send({ ok: true });
  }
}
