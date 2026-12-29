import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IEmailGateway, SendEmailOptions, EmailResult } from './email.interface';

@Injectable()
export class BrevoGateway implements IEmailGateway {
  private readonly logger = new Logger(BrevoGateway.name);
  private readonly apiKey: string;
  private readonly defaultSenderEmail: string;
  private readonly defaultSenderName: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = (this.configService.get<string>('BREVO_API_KEY') || '').trim();

    const rawFrom =
      this.configService.get<string>('BREVO_SENDER_EMAIL') ||
      this.configService.get<string>('EMAIL_FROM') ||
      this.configService.get<string>('SMTP_USER') ||
      'no-reply@barberiasodix.com';

    const parsed = this.parseFrom(rawFrom);
    this.defaultSenderEmail = parsed.email;
    this.defaultSenderName = parsed.name || 'Barbería Sodix';
  }

  private parseFrom(value: string): { email: string; name?: string } {
    const trimmed = value.trim();
    const match = trimmed.match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
    if (match) {
      return {
        name: match[1]?.trim() || undefined,
        email: match[2].trim(),
      };
    }
    return { email: trimmed };
  }

  async enviar(options: SendEmailOptions): Promise<EmailResult> {
    const activeApiKey = options.brevoOverride?.apiKey?.trim() || this.apiKey;
    if (!activeApiKey) {
      return {
        success: false,
        error: 'BREVO_API_KEY no está configurada.',
      };
    }

    const destinatarios = Array.isArray(options.destinatario)
      ? options.destinatario
      : [options.destinatario];

    const to = destinatarios
      .map((email) => email.trim())
      .filter(Boolean)
      .map((email) => ({ email }));

    if (to.length === 0) {
      return {
        success: false,
        error: 'No hay destinatarios válidos.',
      };
    }

    const parsedOverride = options.brevoOverride?.senderEmail
      ? this.parseFrom(options.brevoOverride.senderEmail)
      : undefined;
    const senderEmail = parsedOverride?.email || this.defaultSenderEmail;
    const senderName =
      options.fromName?.trim() ||
      options.brevoOverride?.senderName?.trim() ||
      parsedOverride?.name ||
      this.defaultSenderName;

    const payload: Record<string, unknown> = {
      sender: {
        name: senderName,
        email: senderEmail,
      },
      to,
      subject: options.asunto,
      textContent: options.contenido,
      htmlContent: options.contenidoHtml || options.contenido,
    };

    if (options.replyTo?.trim()) {
      payload.replyTo = { email: options.replyTo.trim() };
    }

    try {
      this.logger.log(
        `Enviando email vía Brevo a ${to.map((d) => d.email).join(', ')} - Asunto: "${options.asunto}"`,
      );

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      let response: Response;
      try {
        response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'content-type': 'application/json',
            'api-key': activeApiKey,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        const errorText = await response.text();
        let errorMsg = `Brevo HTTP ${response.status}`;
        try {
          const parsed = JSON.parse(errorText) as { message?: string };
          if (parsed?.message) errorMsg = `${errorMsg}: ${parsed.message}`;
        } catch {
          if (errorText) errorMsg = `${errorMsg}: ${errorText}`;
        }
        this.logger.error(`Error al enviar email vía Brevo: ${errorMsg}`);
        return {
          success: false,
          error: errorMsg,
        };
      }

      const data = (await response.json()) as { messageId?: string };
      this.logger.log(`Email enviado vía Brevo con éxito. MessageId: ${data.messageId}`);
      return {
        success: true,
        messageId: data.messageId,
      };
    } catch (error: any) {
      const msg =
        error?.name === 'AbortError'
          ? 'Timeout al conectar con la API de Brevo'
          : error?.message || 'Error desconocido al enviar email vía Brevo';
      this.logger.error(`Error al enviar email vía Brevo: ${msg}`);
      return {
        success: false,
        error: msg,
      };
    }
  }
}
