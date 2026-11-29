import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DisponibilidadService } from './disponibilidad.service';
import { DATABASE_CONNECTION } from '../database/kysely.provider';

describe('T-090: DisponibilidadService Unit Tests (Nest DI & Algoritmo de Slots)', () => {
  let service: DisponibilidadService;
  let dbMock: any;

  beforeEach(async () => {
    dbMock = {
      selectFrom: vi.fn(),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        DisponibilidadService,
        { provide: DATABASE_CONNECTION, useValue: dbMock },
      ],
    }).compile();

    service = moduleRef.get<DisponibilidadService>(DisponibilidadService);
  });

  function setupMockDb(options: {
    servicio?: any;
    configuraciones?: any[];
    peluquero?: any;
    peluqueros?: any[];
    excepcionesGlobales?: any[];
    excepcionesPeluquero?: any[];
    horariosLaborales?: any[];
    reservas?: any[];
  }) {
    const {
      servicio = { id: 'srv-1', duracion_minutos: 30, activo: true },
      configuraciones = [
        { clave: 'anticipacion_minima_horas', valor: '1' },
        { clave: 'horizonte_maximo_dias', valor: '60' },
      ],
      peluquero = { id: 'pel-1' },
      peluqueros = [{ id: 'pel-1' }],
      excepcionesGlobales = [],
      excepcionesPeluquero = [],
      horariosLaborales = [
        { hora_inicio: '09:00:00', hora_fin: '13:00:00' },
        { hora_inicio: '14:00:00', hora_fin: '18:00:00' },
      ],
      reservas = [],
    } = options;

    dbMock.selectFrom.mockImplementation((table: string) => {
      if (table === 'servicios') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          executeTakeFirst: vi.fn().mockResolvedValue(servicio),
        };
      }
      if (table === 'configuracion') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          execute: vi.fn().mockResolvedValue(configuraciones),
        };
      }
      if (table === 'usuarios') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          executeTakeFirst: vi.fn().mockResolvedValue(peluquero),
          execute: vi.fn().mockResolvedValue(peluqueros),
        };
      }
      if (table === 'excepciones_horario') {
        return {
          selectAll: vi.fn().mockReturnThis(),
          where: vi.fn().mockImplementation((col: string, op: string, val: any) => {
            return {
              where: vi.fn().mockImplementation((col2: string, op2: string, val2: any) => {
                if (op2 === 'is' && val2 === null) {
                  return { execute: vi.fn().mockResolvedValue(excepcionesGlobales) };
                }
                return { execute: vi.fn().mockResolvedValue(excepcionesPeluquero) };
              }),
              execute: vi.fn().mockResolvedValue(excepcionesPeluquero),
            };
          }),
        };
      }
      if (table === 'horarios_laborales') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          execute: vi.fn().mockResolvedValue(horariosLaborales),
        };
      }
      if (table === 'reservas') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          execute: vi.fn().mockResolvedValue(reservas),
        };
      }
      return {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([]),
        executeTakeFirst: vi.fn().mockResolvedValue(null),
      };
    });
  }

  // Helper para obtener un lunes futuro dentro del horizonte de 60 días
  function obtenerLunesFuturo(): string {
    const d = new Date();
    d.setDate(d.getDate() + ((1 + 7 - d.getDay()) % 7 || 7)); // Próximo lunes
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  it('should throw NotFoundException if servicio does not exist or is inactive', async () => {
    setupMockDb({ servicio: null });

    await expect(
      service.obtenerDisponibilidad({
        servicioId: 'srv-inexistente',
        fecha: obtenerLunesFuturo(),
        peluqueroId: 'pel-1',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException if peluqueroId does not exist or is inactive', async () => {
    setupMockDb({ peluquero: null });

    await expect(
      service.obtenerDisponibilidad({
        servicioId: 'srv-1',
        fecha: obtenerLunesFuturo(),
        peluqueroId: 'pel-inexistente',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should return empty array if date is beyond horizonte_maximo_dias (RN-04)', async () => {
    setupMockDb({});

    const fechaLejana = '2099-01-01';
    const resultado = await service.obtenerDisponibilidad({
      servicioId: 'srv-1',
      fecha: fechaLejana,
      peluqueroId: 'pel-1',
    });

    expect(resultado).toEqual([]);
  });

  it('should generate blocks respecting split schedule (9-13, 14-18), 15 min steps and excluding lunch (13-14)', async () => {
    setupMockDb({
      horariosLaborales: [
        { hora_inicio: '09:00:00', hora_fin: '13:00:00' },
        { hora_inicio: '14:00:00', hora_fin: '18:00:00' },
      ],
      reservas: [],
    });

    const fecha = obtenerLunesFuturo();
    const resultado = await service.obtenerDisponibilidad({
      servicioId: 'srv-1',
      fecha,
      peluqueroId: 'pel-1',
    });

    expect(resultado.length).toBeGreaterThan(0);

    // Primer bloque de la mañana
    expect(resultado[0]).toEqual({
      horaInicio: '09:00',
      horaFin: '09:30',
      peluquerosDisponibles: ['pel-1'],
    });

    // Último bloque de la mañana (termina a las 13:00)
    const ultimoBloqueManana = resultado.find((b) => b.horaInicio === '12:30');
    expect(ultimoBloqueManana).toBeDefined();
    expect(ultimoBloqueManana?.horaFin).toBe('13:00');

    // Confirmar que NO existe bloque que empiece a las 12:45 (porque terminaría a las 13:15, invadiendo el almuerzo)
    const bloqueInvalidoManana = resultado.find((b) => b.horaInicio === '12:45');
    expect(bloqueInvalidoManana).toBeUndefined();

    // Confirmar que NO hay bloques durante el almuerzo (13:00 a 14:00)
    const bloqueAlmuerzo = resultado.find((b) => b.horaInicio === '13:00' || b.horaInicio === '13:30');
    expect(bloqueAlmuerzo).toBeUndefined();

    // Primer bloque de la tarde
    const primerBloqueTarde = resultado.find((b) => b.horaInicio === '14:00');
    expect(primerBloqueTarde).toBeDefined();
    expect(primerBloqueTarde?.horaFin).toBe('14:30');

    // Último bloque de la tarde (17:30 a 18:00)
    const ultimoBloqueTarde = resultado.find((b) => b.horaInicio === '17:30');
    expect(ultimoBloqueTarde).toBeDefined();
    expect(ultimoBloqueTarde?.horaFin).toBe('18:00');
  });

  it('should exclude slots that overlap with an existing CONFIRMADA reservation (RN-01, RN-02)', async () => {
    const fecha = obtenerLunesFuturo();
    const [y, m, d] = fecha.split('-').map(Number);

    setupMockDb({
      horariosLaborales: [
        { hora_inicio: '09:00:00', hora_fin: '13:00:00' },
      ],
      reservas: [
        {
          fecha_hora_inicio: new Date(y, m - 1, d, 10, 0, 0),
          fecha_hora_fin: new Date(y, m - 1, d, 10, 30, 0),
        },
      ],
    });

    const resultado = await service.obtenerDisponibilidad({
      servicioId: 'srv-1',
      fecha,
      peluqueroId: 'pel-1',
    });

    // 09:30-10:00 está libre
    expect(resultado.find((b) => b.horaInicio === '09:30')).toBeDefined();

    // 09:45-10:15 solapa con 10:00-10:30 -> descartado
    expect(resultado.find((b) => b.horaInicio === '09:45')).toBeUndefined();

    // 10:00-10:30 coincide con la reserva -> descartado
    expect(resultado.find((b) => b.horaInicio === '10:00')).toBeUndefined();

    // 10:15-10:45 solapa con 10:00-10:30 -> descartado
    expect(resultado.find((b) => b.horaInicio === '10:15')).toBeUndefined();

    // 10:30-11:00 empieza justo al terminar la reserva -> disponible
    expect(resultado.find((b) => b.horaInicio === '10:30')).toBeDefined();
  });

  it('should return empty list if barber has a CIERRE exception on that date', async () => {
    setupMockDb({
      excepcionesPeluquero: [
        { tipo: 'CIERRE', motivo: 'Vacaciones' },
      ],
    });

    const fecha = obtenerLunesFuturo();
    const resultado = await service.obtenerDisponibilidad({
      servicioId: 'srv-1',
      fecha,
      peluqueroId: 'pel-1',
    });

    expect(resultado).toEqual([]);
  });

  it('should return empty list if there is a global CIERRE exception (peluquero_id IS NULL)', async () => {
    setupMockDb({
      excepcionesGlobales: [
        { tipo: 'CIERRE', motivo: 'Feriado nacional' },
      ],
    });

    const fecha = obtenerLunesFuturo();
    const resultado = await service.obtenerDisponibilidad({
      servicioId: 'srv-1',
      fecha,
      peluqueroId: 'pel-1',
    });

    expect(resultado).toEqual([]);
  });

  it('should replace regular hours when there is a HORARIO_ESPECIAL exception', async () => {
    setupMockDb({
      excepcionesPeluquero: [
        {
          tipo: 'HORARIO_ESPECIAL',
          hora_inicio: '10:00:00',
          hora_fin: '12:00:00',
          motivo: 'Atención especial de medio día',
        },
      ],
    });

    const fecha = obtenerLunesFuturo();
    const resultado = await service.obtenerDisponibilidad({
      servicioId: 'srv-1',
      fecha,
      peluqueroId: 'pel-1',
    });

    // Solo debe haber horarios entre 10:00 y 12:00
    expect(resultado[0].horaInicio).toBe('10:00');
    expect(resultado[resultado.length - 1].horaInicio).toBe('11:30');
    expect(resultado.find((b) => b.horaInicio === '09:00')).toBeUndefined();
    expect(resultado.find((b) => b.horaInicio === '14:00')).toBeUndefined();
  });

  it('should aggregate available slots from multiple active barbers in "cualquiera disponible" mode (D-011)', async () => {
    const fecha = obtenerLunesFuturo();
    const [y, m, d] = fecha.split('-').map(Number);

    // Peluquero 1 tiene reserva de 10:00 a 10:30
    // Peluquero 2 está libre toda la mañana
    dbMock.selectFrom.mockImplementation((table: string) => {
      if (table === 'servicios') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          executeTakeFirst: vi.fn().mockResolvedValue({ id: 'srv-1', duracion_minutos: 30, activo: true }),
        };
      }
      if (table === 'configuracion') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          execute: vi.fn().mockResolvedValue([
            { clave: 'anticipacion_minima_horas', valor: '1' },
            { clave: 'horizonte_maximo_dias', valor: '60' },
          ]),
        };
      }
      if (table === 'usuarios') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          execute: vi.fn().mockResolvedValue([{ id: 'pel-1' }, { id: 'pel-2' }]),
        };
      }
      if (table === 'excepciones_horario') {
        return {
          selectAll: vi.fn().mockReturnThis(),
          where: vi.fn().mockImplementation(() => ({
            where: vi.fn().mockImplementation(() => ({
              execute: vi.fn().mockResolvedValue([]),
            })),
            execute: vi.fn().mockResolvedValue([]),
          })),
        };
      }
      if (table === 'horarios_laborales') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          execute: vi.fn().mockResolvedValue([
            { hora_inicio: '09:00:00', hora_fin: '12:00:00' },
          ]),
        };
      }
      if (table === 'reservas') {
        return {
          select: vi.fn().mockReturnThis(),
          where: vi.fn().mockImplementation((col: string, op: string, val: any) => {
            // Si es para pel-1, tiene reserva a las 10:00
            if (col === 'peluquero_id' && val === 'pel-1') {
              return {
                where: vi.fn().mockReturnValue({
                  where: vi.fn().mockReturnValue({
                    where: vi.fn().mockReturnValue({
                      execute: vi.fn().mockResolvedValue([
                        {
                          fecha_hora_inicio: new Date(y, m - 1, d, 10, 0, 0),
                          fecha_hora_fin: new Date(y, m - 1, d, 10, 30, 0),
                        },
                      ]),
                    }),
                  }),
                }),
              };
            }
            return {
              where: vi.fn().mockReturnValue({
                where: vi.fn().mockReturnValue({
                  where: vi.fn().mockReturnValue({
                    execute: vi.fn().mockResolvedValue([]),
                  }),
                }),
              }),
            };
          }),
        };
      }
      return {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([]),
      };
    });

    const resultado = await service.obtenerDisponibilidad({
      servicioId: 'srv-1',
      fecha,
      // Sin peluqueroId -> modo cualquiera disponible
    });

    expect(resultado.length).toBeGreaterThan(0);

    // A las 09:00, ambos están disponibles
    const slot0900 = resultado.find((b) => b.horaInicio === '09:00');
    expect(slot0900?.peluquerosDisponibles).toContain('pel-1');
    expect(slot0900?.peluquerosDisponibles).toContain('pel-2');

    // A las 10:00, pel-1 está ocupado, pero pel-2 está libre -> el bloque existe con pel-2
    const slot1000 = resultado.find((b) => b.horaInicio === '10:00');
    expect(slot1000).toBeDefined();
    expect(slot1000?.peluquerosDisponibles).toEqual(['pel-2']);
  });
});
