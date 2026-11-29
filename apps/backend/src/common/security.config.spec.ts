import { describe, it, expect, vi } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import {
  getAllowedOrigins,
  isOriginAllowed,
  getCorsConfig,
  getHelmetConfig,
} from './security.config';

describe('T-082 & T-083: Security Hardening (Helmet, CSP & CORS Config)', () => {
  it('1. getAllowedOrigins includes localhost, configured FRONTEND_URL and ngrok patterns', () => {
    const mockConfigService = {
      get: vi.fn((key: string) => {
        if (key === 'FRONTEND_URL') return 'https://barberia-sodix.com/';
        if (key === 'NGROK_URL') return 'https://sodix-tunnel.ngrok-free.app/';
        return null;
      }),
    } as unknown as ConfigService;

    const origins = getAllowedOrigins(mockConfigService);

    expect(origins).toContain('http://localhost:5173');
    expect(origins).toContain('http://127.0.0.1:5173');
    expect(origins).toContain('https://barberia-sodix.com');
    expect(origins).toContain('https://sodix-tunnel.ngrok-free.app');
  });

  it('2. isOriginAllowed accepts legitimate origins and rejects unauthorized/malicious origins', () => {
    const allowed = [
      'http://localhost:5173',
      'https://barberia-sodix.com',
      /^https:\/\/.*\.ngrok-free\.app$/,
    ];

    // Orígenes válidos
    expect(isOriginAllowed('http://localhost:5173', allowed)).toBe(true);
    expect(isOriginAllowed('https://barberia-sodix.com', allowed)).toBe(true);
    expect(isOriginAllowed('https://abc-123.ngrok-free.app', allowed)).toBe(true);

    // Orígenes no autorizados
    expect(isOriginAllowed('http://malicious-site.com', allowed)).toBe(false);
    expect(isOriginAllowed('https://phishing-sodix.com', allowed)).toBe(false);
    expect(isOriginAllowed('http://localhost:8080', allowed)).toBe(false);
  });

  it('3. getCorsConfig allows requests with no origin (curl/server-to-server) and valid origins, blocks untrusted origins', () => {
    const mockConfigService = {
      get: vi.fn(() => 'http://localhost:5173'),
    } as unknown as ConfigService;

    const corsConfig = getCorsConfig(mockConfigService);
    const originFn = corsConfig.origin as Function;

    // Sin origen (mismo servidor, supertest, curl)
    const callbackNull = vi.fn();
    originFn(null, callbackNull);
    expect(callbackNull).toHaveBeenCalledWith(null, true);

    // Origen permitido
    const callbackValid = vi.fn();
    originFn('http://localhost:5173', callbackValid);
    expect(callbackValid).toHaveBeenCalledWith(null, true);

    // Origen no autorizado
    const callbackInvalid = vi.fn();
    originFn('http://attacker.com', callbackInvalid);
    expect(callbackInvalid).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("CORS bloqueado: origen no autorizado 'http://attacker.com'"),
      }),
      false,
    );
  });

  it('4. getHelmetConfig returns middleware function configured with security directives', () => {
    const helmetMiddleware = getHelmetConfig();
    expect(typeof helmetMiddleware).toBe('function');
  });
});
