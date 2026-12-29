export interface SmtpOverrideConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from?: string;
}

export interface SendEmailOptions {
  destinatario: string | string[];
  asunto: string;
  contenido: string;
  contenidoHtml?: string;
  fromName?: string;
  replyTo?: string;
  smtpOverride?: SmtpOverrideConfig;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface IEmailGateway {
  enviar(options: SendEmailOptions): Promise<EmailResult>;
}

export const EMAIL_GATEWAY = 'EMAIL_GATEWAY';
