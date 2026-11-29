import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ServiciosRepository } from './servicios.repository';

describe('ServiciosRepository Unit Tests', () => {
  let repository: ServiciosRepository;
  let dbMock: any;

  beforeEach(() => {
    dbMock = {
      selectFrom: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      execute: vi.fn(),
    };
    repository = new ServiciosRepository(dbMock);
  });

  it('should query active services ordered by name', async () => {
    const mockServicios = [
      { id: 'srv-1', nombre: 'Corte Clásico', precio: '35.00', activo: true },
      { id: 'srv-2', nombre: 'Corte y Barba', precio: '50.00', activo: true },
    ];
    dbMock.execute.mockResolvedValue(mockServicios);

    const result = await repository.obtenerServiciosActivos();

    expect(dbMock.selectFrom).toHaveBeenCalledWith('servicios');
    expect(dbMock.where).toHaveBeenCalledWith('activo', '=', true);
    expect(dbMock.orderBy).toHaveBeenCalledWith('nombre', 'asc');
    expect(result).toEqual(mockServicios);
  });
});
