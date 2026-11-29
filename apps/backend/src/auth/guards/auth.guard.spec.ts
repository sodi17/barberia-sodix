import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthModule } from '../auth.module';
import { AuthGuard } from './auth.guard';
import { TokenService } from '../token.service';
import { AUTH_COOKIE_NAME } from '../constants';

describe('AuthGuard', () => {
  let authGuard: AuthGuard;
  let tokenService: TokenService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: [
            path.resolve(__dirname, '../../../../../.env'),
            path.resolve(__dirname, '../../../.env'),
            '.env',
          ],
        }),
        AuthModule,
      ],
    }).compile();

    authGuard = module.get<AuthGuard>(AuthGuard);
    tokenService = module.get<TokenService>(TokenService);
  });

  const createMockContext = (cookies: Record<string, string>): ExecutionContext => {
    const req = { cookies, user: null };
    return {
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as unknown as ExecutionContext;
  };

  it('should throw UnauthorizedException when no cookie is present', async () => {
    const context = createMockContext({});
    await expect(authGuard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException when token is invalid', async () => {
    const context = createMockContext({ [AUTH_COOKIE_NAME]: 'invalid-token' });
    await expect(authGuard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('should attach user payload to request when token is valid', async () => {
    const payload = { sub: 'usr-1', rol: 'CLIENTE' };
    const token = await tokenService.signToken(payload);
    const req = { cookies: { [AUTH_COOKIE_NAME]: token }, user: null as any };
    const context = {
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as unknown as ExecutionContext;

    const canActivate = await authGuard.canActivate(context);
    expect(canActivate).toBe(true);
    expect(req.user.sub).toBe('usr-1');
  });
});
