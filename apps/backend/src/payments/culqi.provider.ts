import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface CulqiConfig {
  publicKey: string;
  secretKey: string;
  webhookSecret: string;
  webhookUsername?: string;
  webhookPassword?: string;
}

export const CULQI_CONFIG = 'CULQI_CONFIG';

export const CulqiConfigProvider: Provider = {
  provide: CULQI_CONFIG,
  useFactory: (configService: ConfigService): CulqiConfig => {
    return {
      publicKey:
        configService.get<string>('CULQI_PUBLIC_KEY') ||
        process.env.CULQI_PUBLIC_KEY ||
        '',
      secretKey:
        configService.get<string>('CULQI_SECRET_KEY') ||
        process.env.CULQI_SECRET_KEY ||
        '',
      webhookSecret:
        configService.get<string>('CULQI_WEBHOOK_SECRET') ||
        process.env.CULQI_WEBHOOK_SECRET ||
        '',
      webhookUsername:
        configService.get<string>('CULQI_WEBHOOK_USERNAME') ||
        process.env.CULQI_WEBHOOK_USERNAME ||
        '',
      webhookPassword:
        configService.get<string>('CULQI_WEBHOOK_PASSWORD') ||
        process.env.CULQI_WEBHOOK_PASSWORD ||
        '',
    };
  },
  inject: [ConfigService],
};
