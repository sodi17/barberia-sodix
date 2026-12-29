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
        const hasGlobalBrevoKey = Boolean(
          (configService.get<string>('BREVO_API_KEY') || '').trim(),
        );
        return {
          enviar: (options: import('./email.interface').SendEmailOptions) => {
            if (options.brevoOverride?.apiKey?.trim() || hasGlobalBrevoKey) {
              return brevoGateway.enviar(options);
            }
            return smtpGateway.enviar(options);
          },
        };
      },
    },
    EmailService,
  ],
  exports: [EmailService, EMAIL_GATEWAY],
})
export class EmailModule {}
