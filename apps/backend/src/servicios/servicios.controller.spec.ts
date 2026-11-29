import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ServiciosController } from './servicios.controller';
import { ServiciosService } from './servicios.service';

describe('ServiciosController Unit Tests', () => {
  let controller: ServiciosController;
  let serviceMock: any;

  beforeEach(() => {
    serviceMock = {
      obtenerServiciosActivos: vi.fn(),
    };
    controller = new ServiciosController(serviceMock as ServiciosService);
  });

  it('should return active services from service.obtenerServiciosActivos()', async () => {
    const mockServicios = [
      { id: 'srv-1', nombre: 'Corte Clásico', duracion_minutos: 30, precio: '35.00', activo: true },
    ];
    serviceMock.obtenerServiciosActivos.mockResolvedValue(mockServicios);

    const result = await controller.obtenerServiciosActivos();

    expect(serviceMock.obtenerServiciosActivos).toHaveBeenCalled();
    expect(result).toEqual(mockServicios);
  });
});
