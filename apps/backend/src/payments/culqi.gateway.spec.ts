import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { CulqiGatewayService } from './culqi.gateway';
import type { CulqiConfig } from './culqi.provider';

describe('T-041: CulqiGatewayService Unit Tests (Modular Adapter Pattern)', () => {
  let gateway: CulqiGatewayService;
  const configMock: CulqiConfig = {
    publicKey: 'pk_test_123',
    secretKey: 'sk_test_123',
    webhookSecret: 'whsec_123',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    gateway = new CulqiGatewayService(configMock);
  });

  it('successfully creates a charge with Culqi API', async () => {
    const fakeResponse = {
      id: 'chr_test_12345',
      amount: 4500,
      currency_code: 'PEN',
      outcome: { type: 'venta_exitosa' },
      capture: true,
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => fakeResponse,
    } as any);

    const result = await gateway.crearCargo({
      token: 'tkn_test_123',
      montoCentavos: 4500,
      moneda: 'PEN',
      email: 'cliente@test.com',
      descripcion: 'Reserva Barberia Sodix',
    });

    expect(result.id).toBe('chr_test_12345');
    expect(result.estado).toBe('APROBADO');
    expect(result.proveedor).toBe('CULQI');
    expect(result.montoCentavos).toBe(4500);
  });

  it('throws BadRequestException if Culqi returns non-ok response', async () => {
    const errorResponse = {
      user_message: 'Tarjeta con fondos insuficientes.',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      json: async () => errorResponse,
    } as any);

    await expect(
      gateway.crearCargo({
        token: 'tkn_test_failed',
        montoCentavos: 4500,
        moneda: 'PEN',
        email: 'cliente@test.com',
        descripcion: 'Reserva Barberia Sodix',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('successfully processes refund/anulacion with Culqi API', async () => {
    const fakeRefundResponse = {
      id: 'ref_test_999',
      amount: 4500,
      state: 'anulada',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => fakeRefundResponse,
    } as any);

    const refundResult = await gateway.crearReembolso({
      cargoId: 'chr_test_12345',
      montoCentavos: 4500,
      motivo: 'solicitud_comprador',
    });

    expect(refundResult.id).toBe('ref_test_999');
    expect(refundResult.estado).toBe('ANULADO');
    expect(refundResult.tipo).toBe('ANULACION');
    expect(refundResult.proveedor).toBe('CULQI');
  });

  it('validates webhook signature matching configured secret', () => {
    expect(gateway.validarFirmaWebhook({}, 'whsec_123')).toBe(true);
    expect(gateway.validarFirmaWebhook({}, 'whsec_invalid')).toBe(false);
  });
});
