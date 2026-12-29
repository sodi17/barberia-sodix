import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { IEmailGateway, SendEmailOptions, EmailResult } from './email.interface';

@Injectable()
export class SmtpGateway implements IEmailGateway {
  private readonly logger = new Logger(SmtpGateway.name);
  private transporter: Transporter;
  private readonly defaultFrom: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST') || 'smtp.gmail.com';
    const port = Number(this.configService.get<string | number>('SMTP_PORT')) || 465;
    const secure = this.configService.get<string>('SMTP_SECURE') === 'true' || port === 465;
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');

    this.defaultFrom =
      this.configService.get<string>('EMAIL_FROM') ||
      `Barberia Sodix <${user || 'no-reply@barberiasodix.com'}>`;

    if (!user || !pass) {
      this.logger.warn(
        'SMTP_USER o SMTP_PASS no están configurados. El envío de emails estará deshabilitado o fallará.',
      );
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: user && pass ? { user, pass } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      family: 4,
    } as nodemailer.TransportOptions);
  }

  // Permite reemplazar el transporter para pruebas unitarias
  setTransporter(transporter: Transporter) {
    this.transporter = transporter;
  }

  async enviar(options: SendEmailOptions): Promise<EmailResult> {
    try {
      const destinatarioStr = Array.isArray(options.destinatario)
        ? options.destinatario.join(', ')
        : options.destinatario;

      this.logger.log(`Enviando email a ${destinatarioStr} - Asunto: "${options.asunto}"`);

      let fromHeader = options.smtpOverride?.from || this.defaultFrom;
      if (options.fromName && !options.smtpOverride?.from) {
        const matchEmail = this.defaultFrom.match(/<([^>]+)>/);
        const emailAddr = matchEmail ? matchEmail[1] : this.defaultFrom;
        fromHeader = `"${options.fromName}" <${emailAddr}>`;
      } else if (options.fromName && options.smtpOverride?.from && !options.smtpOverride.from.includes('<')) {
        fromHeader = `"${options.fromName}" <${options.smtpOverride.from}>`;
      }

      const activeTransporter = options.smtpOverride
        ? nodemailer.createTransport({
            host: options.smtpOverride.host,
            port: options.smtpOverride.port,
            secure: options.smtpOverride.secure,
            auth: {
              user: options.smtpOverride.user,
              pass: options.smtpOverride.pass,
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
            family: 4,
          } as nodemailer.TransportOptions)
        : this.transporter;

      const info = await activeTransporter.sendMail({
        from: fromHeader,
        replyTo: options.replyTo || undefined,
        to: destinatarioStr,
        subject: options.asunto,
        text: options.contenido,
        html: options.contenidoHtml || options.contenido,
      });

      this.logger.log(`Email enviado con éxito. MessageId: ${info.messageId}`);
      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (error: any) {
      this.logger.error(`Error al enviar email a ${options.destinatario}: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message || 'Error desconocido al enviar email',
      };
    }
  }

  async verificarConexion(): Promise<boolean> {
    try {
      await this.transporter.verify();
      this.logger.log('Conexión con el servidor SMTP establecida exitosamente');
      return true;
    } catch (error: any) {
      this.logger.error(`Error al verificar conexión SMTP: ${error.message}`);
      return false;
    }
  }
}
