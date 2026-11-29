import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmailService } from './email.service';
import { IEmailGateway } from './email.interface';

describe('T-074: EmailService Unit Tests', () => {
  let emailService: EmailService;
  let mockGateway: IEmailGateway;

  beforeEach(() => {
    mockGateway = {
      enviar: vi.fn(),
    };
    emailService = new EmailService(mockGateway);
  });

  it('debe enviar un email correctamente delegando a la pasarela inyectada', async () => {
    vi.spyOn(mockGateway, 'enviar').mockResolvedValueOnce({
      success: true,
      messageId: '<test-msg-123@smtp.gmail.com>',
    });

    const resultado = await emailService.enviar(
      'cliente@ejemplo.com',
      'Confirmación de Cita',
      'Tu cita ha sido confirmada con éxito.',
      '<h1>Tu cita ha sido confirmada con éxito.</h1>',
    );

    expect(resultado.success).toBe(true);
    expect(resultado.messageId).toBe('<test-msg-123@smtp.gmail.com>');
    expect(mockGateway.enviar).toHaveBeenCalledWith({
      destinatario: 'cliente@ejemplo.com',
      asunto: 'Confirmación de Cita',
      contenido: 'Tu cita ha sido confirmada con éxito.',
      contenidoHtml: '<h1>Tu cita ha sido confirmada con éxito.</h1>',
    });
  });

  it('debe soportar el envío sin parámetro de contenido HTML', async () => {
    vi.spyOn(mockGateway, 'enviar').mockResolvedValueOnce({
      success: true,
      messageId: '<test-msg-456@smtp.gmail.com>',
    });

    const resultado = await emailService.enviar(
      'admin@barberiasodix.com',
      'Aviso del sistema',
      'Mensaje en texto plano solamente.',
    );

    expect(resultado.success).toBe(true);
    expect(mockGateway.enviar).toHaveBeenCalledWith({
      destinatario: 'admin@barberiasodix.com',
      asunto: 'Aviso del sistema',
      contenido: 'Mensaje en texto plano solamente.',
      contenidoHtml: undefined,
    });
  });

  it('debe manejar fallos devueltos por la pasarela de forma segura sin lanzar excepción no controlada', async () => {
    vi.spyOn(mockGateway, 'enviar').mockResolvedValueOnce({
      success: false,
      error: 'Conexión rechazada por el servidor SMTP',
    });

    const resultado = await emailService.enviar(
      'invalido@dominio-inexistente.com',
      'Test Fallo',
      'Contenido',
    );

    expect(resultado.success).toBe(false);
    expect(resultado.error).toBe('Conexión rechazada por el servidor SMTP');
  });

  it('debe soportar una lista de destinatarios (array)', async () => {
    vi.spyOn(mockGateway, 'enviar').mockResolvedValueOnce({
      success: true,
      messageId: '<test-msg-789@smtp.gmail.com>',
    });

    const destinatarios = ['cliente1@ejemplo.com', 'cliente2@ejemplo.com'];
    const resultado = await emailService.enviar(
      destinatarios,
      'Aviso general',
      'Estimados clientes...',
    );

    expect(resultado.success).toBe(true);
    expect(mockGateway.enviar).toHaveBeenCalledWith({
      destinatario: destinatarios,
      asunto: 'Aviso general',
      contenido: 'Estimados clientes...',
      contenidoHtml: undefined,
    });
  });
});
