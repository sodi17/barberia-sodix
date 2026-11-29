import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PagosController } from './pagos.controller';
import { PagosService } from './pagos.service';
import type { CrearPagoDto } from '@barberia-sodix/shared';

describe('T-045: PagosController Unit Tests', () => {
  let controller: PagosController;
  let serviceMock: Partial<Record<keyof PagosService, any>>;

  beforeEach(() => {
    serviceMock = {
      procesarPago: vi.fn(),
    };
    controller = new PagosController(serviceMock as unknown as PagosService);
  });

  it('delegates payment processing to PagosService with authenticated user data', async () => {
    const dto: CrearPagoDto = {
      reservaId: '123e4567-e89b-12d3-a456-426614174000',
      culqiToken: 'tkn_test_culqi_123',
      medioPago: 'TARJETA',
    };

    const mockResponse = {
      id: 'pago-1',
      reservaId: dto.reservaId,
      estado: 'APROBADO' as const,
      montoAbono: 35.0,
      saldoPendiente: 0.0,
      medioPago: 'TARJETA' as const,
      culqiChargeId: 'chr_test_999',
    };

    serviceMock.procesarPago.mockResolvedValueOnce(mockResponse);

    const result = await controller.procesarPago('cliente-123', 'cliente@sodix.com', dto);

    expect(serviceMock.procesarPago).toHaveBeenCalledWith(
      'cliente-123',
      'cliente@sodix.com',
      dto,
    );
    expect(result).toEqual(mockResponse);
  });
});
