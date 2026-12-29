import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BrevoGateway } from './brevo.gateway';

describe('BrevoGateway', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  function crearConfig(values: Record<string, string | undefined>) {
    return {
      get: vi.fn((key: string) => values[key]),
    } as unknown as ConfigService;
  }

  it('envía correo correctamente usando la API HTTPS de Brevo', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: '<brevo-msg-1>' }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const gateway = new BrevoGateway(
      crearConfig({
        BREVO_API_KEY: 'xkeysib-test-123',
        EMAIL_FROM: '"Barbería Sodix" <sdeniss763@gmail.com>',
      }),
    );

    const result = await gateway.enviar({
      destinatario: 'cliente@test.com',
      asunto: 'Reserva Confirmada',
      contenido: 'Texto plano',
      contenidoHtml: '<p>HTML</p>',
      fromName: 'Barbería Reyes',
      replyTo: 'contacto@reyes.com',
    });

    expect(result).toEqual({ success: true, messageId: '<brevo-msg-1>' });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect(init.headers['api-key']).toBe('xkeysib-test-123');

    const body = JSON.parse(init.body);
    expect(body.sender).toEqual({
      name: 'Barbería Reyes',
      email: 'sdeniss763@gmail.com',
    });
    expect(body.replyTo).toEqual({ email: 'contacto@reyes.com' });
    expect(body.to).toEqual([{ email: 'cliente@test.com' }]);
    expect(body.subject).toBe('Reserva Confirmada');
    expect(body.textContent).toBe('Texto plano');
    expect(body.htmlContent).toBe('<p>HTML</p>');
  });

  it('devuelve error descriptivo si Brevo responde con error HTTP', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({ message: 'Key not found' }),
    }) as unknown as typeof fetch;

    const gateway = new BrevoGateway(
      crearConfig({
        BREVO_API_KEY: 'invalid-key',
        BREVO_SENDER_EMAIL: 'sdeniss763@gmail.com',
      }),
    );

    const result = await gateway.enviar({
      destinatario: 'cliente@test.com',
      asunto: 'Prueba',
      contenido: 'Hola',
    });

    expect(result).toEqual({
      success: false,
      error: 'Brevo HTTP 401: Key not found',
    });
  });

  it('prioriza brevoOverride por barbería cuando está presente', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: '<brevo-tenant-1>' }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const gateway = new BrevoGateway(crearConfig({}));

    const result = await gateway.enviar({
      destinatario: 'cliente@test.com',
      asunto: 'Boleta Propia',
      contenido: 'Hola',
      fromName: 'Barbería Reyes',
      brevoOverride: {
        apiKey: 'xkeysib-tenant-reyes',
        senderEmail: 'reyes@gmail.com',
        senderName: 'Barbería Reyes',
      },
    });

    expect(result).toEqual({ success: true, messageId: '<brevo-tenant-1>' });
    const [, init] = mockFetch.mock.calls[0];
    expect(init.headers['api-key']).toBe('xkeysib-tenant-reyes');
    const body = JSON.parse(init.body);
    expect(body.sender).toEqual({
      name: 'Barbería Reyes',
      email: 'reyes@gmail.com',
    });
  });

  it('devuelve error si BREVO_API_KEY no está configurada', async () => {
    const gateway = new BrevoGateway(crearConfig({}));

    const result = await gateway.enviar({
      destinatario: 'cliente@test.com',
      asunto: 'Prueba',
      contenido: 'Hola',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('BREVO_API_KEY');
  });
});
