import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  EMAIL_GATEWAY,
  type IEmailGateway,
  type EmailResult,
  type SmtpOverrideConfig,
  type BrevoOverrideConfig,
} from './email.interface';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    @Inject(EMAIL_GATEWAY)
    private readonly emailGateway: IEmailGateway,
  ) {}

  /**
   * Envía un email utilizando la pasarela configurada (Brevo HTTPS o SMTP)
   * @param destinatario Dirección de correo del destinatario (o lista de direcciones)
   * @param asunto Título o asunto del correo
   * @param contenido Texto plano del mensaje
   * @param contenidoHtml Formato HTML opcional enriquecido
   */
  async enviar(
    destinatario: string | string[],
    asunto: string,
    contenido: string,
    contenidoHtml?: string,
    meta?: {
      fromName?: string;
      replyTo?: string;
      smtpOverride?: SmtpOverrideConfig;
      brevoOverride?: BrevoOverrideConfig;
    },
  ): Promise<EmailResult> {
    this.logger.debug(`EmailService.enviar solicitado para: ${destinatario}`);

    return this.emailGateway.enviar({
      destinatario,
      asunto,
      contenido,
      contenidoHtml,
      ...(meta?.fromName ? { fromName: meta.fromName } : {}),
      ...(meta?.replyTo ? { replyTo: meta.replyTo } : {}),
      ...(meta?.smtpOverride ? { smtpOverride: meta.smtpOverride } : {}),
      ...(meta?.brevoOverride ? { brevoOverride: meta.brevoOverride } : {}),
    });
  }
}
