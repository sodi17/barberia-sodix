import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PeluqueroRepository } from './peluquero.repository';

describe('PeluqueroRepository Unit Tests', () => {
  let repository: PeluqueroRepository;
  let dbMock: any;

  beforeEach(() => {
    dbMock = {
      selectFrom: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      execute: vi.fn(),
    };
    repository = new PeluqueroRepository(dbMock);
  });

  it('should query active barbers with left join to perfiles_peluquero', async () => {
    const mockPeluqueros = [
      {
        id: 'usr-barber-1',
        nombre: 'Carlos Barber',
        especialidad: 'Cortes clásicos',
        bio: '10 años de experiencia',
        foto_url: 'https://example.com/carlos.jpg',
      },
      {
        id: 'usr-barber-2',
        nombre: 'Diego Barber',
        especialidad: null,
        bio: null,
        foto_url: null,
      },
    ];
    dbMock.execute.mockResolvedValue(mockPeluqueros);

    const result = await repository.obtenerPeluquerosActivos();

    expect(dbMock.selectFrom).toHaveBeenCalledWith('usuarios');
    expect(dbMock.leftJoin).toHaveBeenCalledWith(
      'perfiles_peluquero',
      'perfiles_peluquero.usuario_id',
      'usuarios.id',
    );
    expect(dbMock.where).toHaveBeenCalledWith('usuarios.rol', '=', 'PELUQUERO');
    expect(dbMock.where).toHaveBeenCalledWith('usuarios.activo', '=', true);
    expect(dbMock.orderBy).toHaveBeenCalledWith('usuarios.nombre', 'asc');
    expect(result).toEqual(mockPeluqueros);
  });
});
