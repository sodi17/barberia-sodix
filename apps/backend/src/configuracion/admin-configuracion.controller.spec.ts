import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminConfiguracionController } from './admin-configuracion.controller';
import { ConfiguracionService } from './configuracion.service';

describe('AdminConfiguracionController (T-073, F-41, F-42, RN-13-bis)', () => {
  let controller: AdminConfiguracionController;
  let mockService: Partial<Record<keyof ConfiguracionService, any>>;

  beforeEach(() => {
    mockService = {
      obtenerConfiguracionAdmin: vi.fn().mockResolvedValue({
        tipoAbono: 'PORCENTAJE',
        porcentajeAbono: 50,
        montoFijoAbono: 20.0,
        anticipacionMinimaHoras: 2,
        horizonteMaximoDias: 30,
        limiteCancelacionHoras: 2,
        ventanaReservaTemporalMinutos: 15,
        permitirPagoEnLocalReservaManual: true,
      }),
      actualizarConfiguracionAdmin: vi.fn().mockResolvedValue({
        tipoAbono: 'MONTO_FIJO',
        porcentajeAbono: 50,
        montoFijoAbono: 25.0,
        anticipacionMinimaHoras: 2,
        horizonteMaximoDias: 30,
        limiteCancelacionHoras: 2,
        ventanaReservaTemporalMinutos: 15,
        permitirPagoEnLocalReservaManual: true,
      }),
    };

    controller = new AdminConfiguracionController(mockService as ConfiguracionService);
  });

  it('GET /api/admin/configuracion delegates to service', async () => {
    const res = await controller.obtenerConfiguracion();
    expect(mockService.obtenerConfiguracionAdmin).toHaveBeenCalled();
    expect(res.tipoAbono).toBe('PORCENTAJE');
    expect(res.porcentajeAbono).toBe(50);
  });

  it('PATCH /api/admin/configuracion delegates update to service', async () => {
    const res = await controller.actualizarConfiguracion({
      tipoAbono: 'MONTO_FIJO',
      montoFijoAbono: 25.0,
    });
    expect(mockService.actualizarConfiguracionAdmin).toHaveBeenCalledWith({
      tipoAbono: 'MONTO_FIJO',
      montoFijoAbono: 25.0,
    });
    expect(res.tipoAbono).toBe('MONTO_FIJO');
    expect(res.montoFijoAbono).toBe(25.0);
  });
});
