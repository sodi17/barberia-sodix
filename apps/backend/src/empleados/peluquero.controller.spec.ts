import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PeluqueroController } from './peluquero.controller';
import { PeluqueroService } from './peluquero.service';

describe('PeluqueroController Unit Tests', () => {
  let controller: PeluqueroController;
  let serviceMock: any;

  beforeEach(() => {
    serviceMock = {
      obtenerPeluquerosActivos: vi.fn(),
    };
    controller = new PeluqueroController(serviceMock as PeluqueroService);
  });

  it('should return active barbers from service.obtenerPeluquerosActivos()', async () => {
    const mockPeluqueros = [
      {
        id: 'usr-1',
        nombre: 'Carlos Barber',
        especialidad: 'Cortes clásicos',
        bio: 'Experto',
        foto_url: null,
      },
    ];
    serviceMock.obtenerPeluquerosActivos.mockResolvedValue(mockPeluqueros);

    const result = await controller.obtenerPeluquerosActivos();

    expect(serviceMock.obtenerPeluquerosActivos).toHaveBeenCalled();
    expect(result).toEqual(mockPeluqueros);
  });
});
