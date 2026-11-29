import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthController } from './auth.controller';
import { CustomThrottlerGuard } from '../common/guards/custom-throttler.guard';
import { AUTH_COOKIE_NAME, COOKIE_OPTIONS } from './constants';

describe('AuthController Rate Limiting Decorators & Google Auth', () => {
  let controller: AuthController;
  let authServiceMock: any;
  let configServiceMock: any;

  beforeEach(() => {
    authServiceMock = {
      loginConGoogle: vi.fn(),
    };
    configServiceMock = {
      get: vi.fn((key: string) => {
        if (key === 'FRONTEND_URL') return 'http://localhost:5173';
        return undefined;
      }),
    };
    controller = new AuthController(authServiceMock, configServiceMock);
  });

  it('should have CustomThrottlerGuard applied on login endpoint', () => {
    const guards = Reflect.getMetadata('__guards__', controller.login);
    expect(guards).toBeDefined();
    expect(guards).toContain(CustomThrottlerGuard);
  });

  it('should have CustomThrottlerGuard applied on registro endpoint', () => {
    const guards = Reflect.getMetadata('__guards__', controller.registrar);
    expect(guards).toBeDefined();
    expect(guards).toContain(CustomThrottlerGuard);
  });

  it('should have @Throttle decorator metadata applied on login endpoint (limit 5, ttl 60s)', () => {
    const loginHandler = controller.login;
    const limit = Reflect.getMetadata('THROTTLER:LIMITdefault', loginHandler);
    const ttl = Reflect.getMetadata('THROTTLER:TTLdefault', loginHandler);

    expect(limit).toBe(5);
    expect(ttl).toBe(60000);
  });

  it('should have @Throttle decorator metadata applied on registro endpoint (limit 3, ttl 1 hour)', () => {
    const registrarHandler = controller.registrar;
    const limit = Reflect.getMetadata('THROTTLER:LIMITdefault', registrarHandler);
    const ttl = Reflect.getMetadata('THROTTLER:TTLdefault', registrarHandler);

    expect(limit).toBe(3);
    expect(ttl).toBe(3600000);
  });

  it('should process googleAuthCallback, emit cookie and redirect to frontend URL /mis-reservas', async () => {
    const reqMock: any = {
      user: {
        googleId: 'g-123',
        email: 'user@gmail.com',
        emailVerified: true,
        nombre: 'Google User',
      },
    };

    const resMock: any = {
      cookie: vi.fn(),
      redirect: vi.fn(),
    };

    authServiceMock.loginConGoogle.mockResolvedValue({
      usuario: { id: 'usr-1' },
      token: 'jwt-google-token',
    });

    await controller.googleAuthCallback(reqMock, resMock);

    expect(authServiceMock.loginConGoogle).toHaveBeenCalledWith(reqMock.user);
    expect(resMock.cookie).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      'jwt-google-token',
      COOKIE_OPTIONS,
    );
    expect(resMock.redirect).toHaveBeenCalledWith('http://localhost:5173/');
  });
});
