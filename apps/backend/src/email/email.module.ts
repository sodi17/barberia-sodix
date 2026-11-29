import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EMAIL_GATEWAY } from './email.interface';
import { SmtpGateway } from './smtp.gateway';
import { EmailService } from './email.service';

@Module({
  imports: [ConfigModule],
  providers: [
    SmtpGateway,
    {
      provide: EMAIL_GATEWAY,
      useExisting: SmtpGateway,
    },
    EmailService,
  ],
  exports: [EmailService, EMAIL_GATEWAY],
})
export class EmailModule {}
