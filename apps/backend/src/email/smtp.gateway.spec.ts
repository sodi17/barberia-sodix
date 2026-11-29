import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { SmtpGateway } from './smtp.gateway';

describe('T-074: SmtpGateway Unit Tests', () => {
  let gateway: SmtpGateway;
  let mockConfigService: Partial<Record<keyof ConfigService, any>>;
  let mockTransporter: any;

  beforeEach(() => {
    mockConfigService = {
      get: vi.fn((key: string) => {
        const config: Record<string, any> = {
          SMTP_HOST: 'smtp.gmail.com',
          SMTP_PORT: '465',
          SMTP_SECURE: 'true',
          SMTP_USER: 'test@gmail.com',
          SMTP_PASS: 'testpass123',
          EMAIL_FROM: 'Barberia Sodix <test@gmail.com>',
        };
        return config[key];
      }),
    };

    mockTransporter = {
      sendMail: vi.fn(),
      verify: vi.fn(),
    };

    gateway = new SmtpGateway(mockConfigService as unknown as ConfigService);
    gateway.setTransporter(mockTransporter);
  });

  it('debe enviar un correo exitosamente usando nodemailer sendMail', async () => {
    mockTransporter.sendMail.mockResolvedValueOnce({
      messageId: '<msg-id-123@smtp.gmail.com>',
    });

    const resultado = await gateway.enviar({
      destinatario: 'destinatario@correo.com',
      asunto: 'Reserva Confirmada',
      contenido: 'Tu cita está agendada.',
      contenidoHtml: '<p>Tu cita está agendada.</p>',
    });

    expect(resultado.success).toBe(true);
    expect(resultado.messageId).toBe('<msg-id-123@smtp.gmail.com>');
    expect(mockTransporter.sendMail).toHaveBeenCalledWith({
      from: 'Barberia Sodix <test@gmail.com>',
      to: 'destinatario@correo.com',
      subject: 'Reserva Confirmada',
      text: 'Tu cita está agendada.',
      html: '<p>Tu cita está agendada.</p>',
    });
  });

  it('debe formatear múltiples destinatarios separados por coma', async () => {
    mockTransporter.sendMail.mockResolvedValueOnce({
      messageId: '<msg-multi-456>',
    });

    const resultado = await gateway.enviar({
      destinatario: ['uno@test.com', 'dos@test.com'],
      asunto: 'Notificación Múltiple',
      contenido: 'Hola a todos',
    });

    expect(resultado.success).toBe(true);
    expect(mockTransporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'uno@test.com, dos@test.com',
      }),
    );
  });

  it('debe capturar errores de nodemailer y devolver objeto de fallo sin romper la aplicación', async () => {
    mockTransporter.sendMail.mockRejectedValueOnce(
      new Error('Invalid login: 535-5.7.8 Username and Password not accepted'),
    );

    const resultado = await gateway.enviar({
      destinatario: 'fallo@correo.com',
      asunto: 'Test Fallo',
      contenido: 'Prueba',
    });

    expect(resultado.success).toBe(false);
    expect(resultado.error).toContain('Invalid login');
  });

  it('verificarConexion devuelve true si el transporter se verifica correctamente', async () => {
    mockTransporter.verify.mockResolvedValueOnce(true);

    const ok = await gateway.verificarConexion();
    expect(ok).toBe(true);
  });

  it('verificarConexion devuelve false si el transporter falla', async () => {
    mockTransporter.verify.mockRejectedValueOnce(new Error('Connection timeout'));

    const ok = await gateway.verificarConexion();
    expect(ok).toBe(false);
  });
});
