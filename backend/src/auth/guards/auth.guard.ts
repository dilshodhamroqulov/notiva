import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { AuthService } from '../auth.service';
import { SessionUser } from '../auth.types';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<FastifyRequest & { user?: SessionUser; sessionToken?: string }>();
    const token = this.authService.extractToken(req);
    if (!token) {
      throw new UnauthorizedException({ error: 'unauthorized' });
    }
    const user = await this.authService.getSessionUser(token);
    if (!user) {
      throw new UnauthorizedException({ error: 'unauthorized' });
    }
    req.user = user;
    req.sessionToken = token;
    return true;
  }
}
