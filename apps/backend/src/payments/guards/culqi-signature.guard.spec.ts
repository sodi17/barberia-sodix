import { describe, it, expect } from 'vitest';
import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { CulqiSignatureGuard } from './culqi-signature.guard';
import type { CulqiConfig } from '../culqi.provider';

describe('T-046: CulqiSignatureGuard Unit Tests', () => {
  const config: CulqiConfig = {
    publicKey: 'pk_test_dummy_key_123',
    secretKey: 'sk_test_dummy_key_456',
    webhookUsername: 'sodix_webhook',
    webhookPassword: 'whsec_barberia_sodix_2026_x89a',
    webhookSecret: 'whsec_barberia_sodix_2026_x89a',
  };

  const guard = new CulqiSignatureGuard(config);

  function createMockContext(headers: Record<string, string>): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          headers,
        }),
      }),
    } as unknown as ExecutionContext;
  }

  it('allows request with valid HTTP Basic Auth credentials', () => {
    const validBasic = Buffer.from('sodix_webhook:whsec_barberia_sodix_2026_x89a').toString('base64');
    const ctx = createMockContext({
      authorization: `Basic ${validBasic}`,
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows request with valid Bearer webhook secret', () => {
    const ctx = createMockContext({
      authorization: 'Bearer whsec_barberia_sodix_2026_x89a',
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('throws UnauthorizedException when no auth header is sent', () => {
    const ctx = createMockContext({});

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException with incorrect Basic Auth password', () => {
    const invalidBasic = Buffer.from('sodix_webhook:wrong_password').toString('base64');
    const ctx = createMockContext({
      authorization: `Basic ${invalidBasic}`,
    });

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException with incorrect Basic Auth username', () => {
    const invalidBasic = Buffer.from('wrong_user:whsec_barberia_sodix_2026_x89a').toString('base64');
    const ctx = createMockContext({
      authorization: `Basic ${invalidBasic}`,
    });

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });
});
