import { describe, it, expect } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { CulqiConfigProvider, CULQI_CONFIG, type CulqiConfig } from './culqi.provider';

describe('T-041: CulqiConfigProvider Unit Tests', () => {
  it('reads all Culqi keys properly from ConfigService', () => {
    const configServiceMock = {
      get: (key: string) => {
        const values: Record<string, string> = {
          CULQI_PUBLIC_KEY: 'pk_test_mock_dummy_key_123',
          CULQI_SECRET_KEY: 'sk_test_mock_dummy_key_123',
          CULQI_WEBHOOK_USERNAME: 'sodix_webhook_mock',
          CULQI_WEBHOOK_PASSWORD: 'whsec_mock_dummy_password_123',
          CULQI_WEBHOOK_SECRET: 'whsec_mock_dummy_password_123',
        };
        return values[key];
      },
    } as unknown as ConfigService;

    const factory = (CulqiConfigProvider as any).useFactory;
    const config: CulqiConfig = factory(configServiceMock);

    expect(config.publicKey).toBe('pk_test_mock_dummy_key_123');
    expect(config.secretKey).toBe('sk_test_mock_dummy_key_123');
    expect(config.webhookUsername).toBe('sodix_webhook_mock');
    expect(config.webhookPassword).toBe('whsec_mock_dummy_password_123');
    expect(config.webhookSecret).toBe('whsec_mock_dummy_password_123');
  });

  it('exports CULQI_CONFIG injection token', () => {
    expect(CULQI_CONFIG).toBe('CULQI_CONFIG');
  });
});
