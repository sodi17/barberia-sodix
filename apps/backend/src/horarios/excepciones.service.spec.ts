import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ExcepcionesService } from './excepciones.service';
import { ExcepcionesRepository } from './excepciones.repository';
import { PeluqueroRepository } from '../empleados/peluquero.repository';

describe('ExcepcionesService Unit Tests (T-062, F-33)', () => {
  let service: ExcepcionesService;
  let excepcionesRepoMock: any;
  let peluqueroRepoMock: any;

  beforeEach(() => {
    excepcionesRepoMock = {
      obtenerTodas: vi.fn(),
      crearBatch: vi.fn(),
      obtenerPorId: vi.fn(),
      eliminar: vi.fn(),
    };
    peluqueroRepoMock = {
      obtenerPorId: vi.fn(),
    };
    service = new ExcepcionesService(
      excepcionesRepoMock as ExcepcionesRepository,
      peluqueroRepoMock as PeluqueroRepository,
    );
  });

  it('1. should list all exceptions via repository', async () => {
    const mockExcepciones = [
      { id: 'exc-1', fecha: '2026-12-25', tipo: 'CIERRE', peluquero_id: null, motivo: 'Navidad' },
    ];
    excepcionesRepoMock.obtenerTodas.mockResolvedValue(mockExcepciones);

    const result = await service.listarExcepciones({ desde: '2026-12-01' });

    expect(excepcionesRepoMock.obtenerTodas).toHaveBeenCalledWith({ desde: '2026-12-01' });
    expect(result).toEqual(mockExcepciones);
  });

  it('2. should create a global shop exception when peluqueroId is null (Feriado Global)', async () => {
    const dto = {
      peluqueroId: null,
      fecha: '2026-07-28',
      tipo: 'CIERRE' as const,
      motivo: 'Fiestas Patrias',
    };

    excepcionesRepoMock.crearBatch.mockResolvedValue([
      { id: 'exc-2', fecha: '2026-07-28', tipo: 'CIERRE', peluquero_id: null, motivo: 'Fiestas Patrias' },
    ]);

    const result = await service.crearExcepcion(dto);

    expect(peluqueroRepoMock.obtenerPorId).not.toHaveBeenCalled();
    expect(excepcionesRepoMock.crearBatch).toHaveBeenCalledWith([
      {
        peluquero_id: null,
        fecha: '2026-07-28',
        tipo: 'CIERRE',
        hora_inicio: null,
        hora_fin: null,
        motivo: 'Fiestas Patrias',
      },
    ]);
    expect(result).toHaveLength(1);
  });

  it('3. should create exception for a specific barber when peluqueroId is provided', async () => {
    const dto = {
      peluqueroId: 'barber-uuid-1',
      fecha: '2026-09-15',
      tipo: 'CIERRE' as const,
      motivo: 'Cita médica personal',
    };

    peluqueroRepoMock.obtenerPorId.mockResolvedValue({ id: 'barber-uuid-1', nombre: 'Carlos' });
    excepcionesRepoMock.crearBatch.mockResolvedValue([
      { id: 'exc-3', fecha: '2026-09-15', tipo: 'CIERRE', peluquero_id: 'barber-uuid-1', motivo: 'Cita médica personal' },
    ]);

    const result = await service.crearExcepcion(dto);

    expect(peluqueroRepoMock.obtenerPorId).toHaveBeenCalledWith('barber-uuid-1');
    expect(excepcionesRepoMock.crearBatch).toHaveBeenCalledWith([
      {
        peluquero_id: 'barber-uuid-1',
        fecha: '2026-09-15',
        tipo: 'CIERRE',
        hora_inicio: null,
        hora_fin: null,
        motivo: 'Cita médica personal',
      },
    ]);
    expect(result).toHaveLength(1);
  });

  it('4. should throw NotFoundException when specified barber does not exist', async () => {
    peluqueroRepoMock.obtenerPorId.mockResolvedValue(null);

    await expect(
      service.crearExcepcion({
        peluqueroId: 'non-existent-barber',
        fecha: '2026-09-15',
        tipo: 'CIERRE',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('5. should expand date range when fechaFin is provided', async () => {
    const dto = {
      peluqueroId: null,
      fecha: '2026-10-08',
      fechaFin: '2026-10-10',
      tipo: 'CIERRE' as const,
      motivo: 'Feriado Largo',
    };

    excepcionesRepoMock.crearBatch.mockResolvedValue([{}, {}, {}]);

    await service.crearExcepcion(dto);

    expect(excepcionesRepoMock.crearBatch).toHaveBeenCalledWith([
      expect.objectContaining({ fecha: '2026-10-08', peluquero_id: null }),
      expect.objectContaining({ fecha: '2026-10-09', peluquero_id: null }),
      expect.objectContaining({ fecha: '2026-10-10', peluquero_id: null }),
    ]);
  });

  it('6. should delete exception or throw NotFoundException', async () => {
    excepcionesRepoMock.obtenerPorId.mockResolvedValueOnce({ id: 'exc-1' });
    excepcionesRepoMock.eliminar.mockResolvedValueOnce({ id: 'exc-1' });

    const result = await service.eliminarExcepcion('exc-1');
    expect(excepcionesRepoMock.eliminar).toHaveBeenCalledWith('exc-1');
    expect(result).toEqual({ id: 'exc-1' });

    excepcionesRepoMock.obtenerPorId.mockResolvedValueOnce(null);
    await expect(service.eliminarExcepcion('invalid-id')).rejects.toThrow(NotFoundException);
  });
});
