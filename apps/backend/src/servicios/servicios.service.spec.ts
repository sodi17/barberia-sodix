import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ServiciosService } from './servicios.service';
import { ServiciosRepository } from './servicios.repository';

describe('ServiciosService Unit Tests', () => {
  let service: ServiciosService;
  let repositoryMock: any;

  beforeEach(() => {
    repositoryMock = {
      obtenerServiciosActivos: vi.fn(),
    };
    service = new ServiciosService(repositoryMock as ServiciosRepository);
  });

  it('should call repository.obtenerServiciosActivos and return the list of active services', async () => {
    const mockServicios = [
      { id: 'srv-1', nombre: 'Corte Clásico', duracion_minutos: 30, precio: '35.00', activo: true },
    ];
    repositoryMock.obtenerServiciosActivos.mockResolvedValue(mockServicios);

    const result = await service.obtenerServiciosActivos();

    expect(repositoryMock.obtenerServiciosActivos).toHaveBeenCalled();
    expect(result).toEqual(mockServicios);
  });
});
