import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { TokenService } from '../token.service';
import { AUTH_COOKIE_NAME } from '../constants';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly tokenService: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = request.cookies?.[AUTH_COOKIE_NAME];

    if (!token) {
      throw new UnauthorizedException({
        error: {
          code: 'UNAUTHORIZED',
          message: 'No se encontró el token de autenticación.',
        },
      });
    }

    try {
      const payload = await this.tokenService.verifyToken(token);
      request.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Token de autenticación inválido o expirado.',
        },
      });
    }
  }
}
