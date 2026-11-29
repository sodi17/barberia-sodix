import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { GoogleStrategy } from './google.strategy';

describe('GoogleStrategy Unit Tests', () => {
  let strategy: GoogleStrategy;
  let configServiceMock: any;

  beforeEach(() => {
    configServiceMock = {
      getOrThrow: vi.fn((key: string) => {
        if (key === 'GOOGLE_CLIENT_ID') return 'dummy-client-id';
        if (key === 'GOOGLE_CLIENT_SECRET') return 'dummy-client-secret';
        if (key === 'GOOGLE_CALLBACK_URL') return 'http://localhost:3000/api/auth/google/callback';
        throw new Error(`Missing config key: ${key}`);
      }),
    };

    strategy = new GoogleStrategy(configServiceMock as ConfigService);
  });

  it('should instantiate GoogleStrategy with environment variables', () => {
    expect(strategy).toBeDefined();
    expect(configServiceMock.getOrThrow).toHaveBeenCalledWith('GOOGLE_CLIENT_ID');
    expect(configServiceMock.getOrThrow).toHaveBeenCalledWith('GOOGLE_CLIENT_SECRET');
    expect(configServiceMock.getOrThrow).toHaveBeenCalledWith('GOOGLE_CALLBACK_URL');
  });

  it('should extract payload cleanly from Google profile', async () => {
    const mockProfile: any = {
      id: 'google-sub-999',
      displayName: 'Carlos Mendoza',
      emails: [{ value: 'carlos@gmail.com', verified: true }],
      _json: { email_verified: true },
    };

    const doneSpy = vi.fn();
    const result = await strategy.validate('access-token', 'refresh-token', mockProfile, doneSpy);

    expect(result).toEqual({
      googleId: 'google-sub-999',
      email: 'carlos@gmail.com',
      emailVerified: true,
      nombre: 'Carlos Mendoza',
    });
    expect(doneSpy).toHaveBeenCalledWith(null, result);
  });
});
