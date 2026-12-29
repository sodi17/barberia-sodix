import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EMAIL_GATEWAY } from './email.interface';
import { SmtpGateway } from './smtp.gateway';
import { BrevoGateway } from './brevo.gateway';
import { EmailService } from './email.service';

@Module({
  imports: [ConfigModule],
  providers: [
    SmtpGateway,
    BrevoGateway,
    {
      provide: EMAIL_GATEWAY,
      inject: [ConfigService, BrevoGateway, SmtpGateway],
      useFactory: (
        configService: ConfigService,
        brevoGateway: BrevoGateway,
        smtpGateway: SmtpGateway,
      ) => {
        const brevoKey = (configService.get<string>('BREVO_API_KEY') || '').trim();
        return brevoKey ? brevoGateway : smtpGateway;
      },
    },
    EmailService,
  ],
  exports: [EmailService, EMAIL_GATEWAY],
})
export class EmailModule {}
