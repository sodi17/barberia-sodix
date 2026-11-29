import { ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const userTracker = req.user?.sub || req.user?.id;
    const clientIp =
      (typeof req.headers?.['x-forwarded-for'] === 'string' &&
        req.headers['x-forwarded-for'].split(',')[0].trim()) ||
      req.ip ||
      req.socket?.remoteAddress ||
      '127.0.0.1';

    return userTracker ? `user:${userTracker}:${clientIp}` : `ip:${clientIp}`;
  }

  protected async throwThrottlingException(
    _context: ExecutionContext,
  ): Promise<void> {
    throw new HttpException(
      {
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Demasiadas peticiones. Por favor, intente de nuevo más tarde.',
        },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
