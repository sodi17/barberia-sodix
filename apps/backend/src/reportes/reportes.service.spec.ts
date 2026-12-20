import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { ReportesService } from './reportes.service';
import { ReportesRepository } from './reportes.repository';

describe('ReportesService (T-070, F-37)', () => {
  let service: ReportesService;
  let mockRepo: Partial<Record<keyof ReportesRepository, any>>;

  const mockCitasPeriodo = [
    {
      periodo: '2026-09-15',
      total: 3,
      confirmadas: 2,
      completadas: 1,
      canceladas: 0,
      noShow: 0,
    },
    {
      periodo: '2026-09-16',
      total: 4,
      confirmadas: 1,
      completadas: 2,
      canceladas: 1,
      noShow: 0,
    },
  ];

  const mockServiciosFilas = [
    {
      servicioId: 'serv-1',
      servicioNombre: 'Corte Clásico',
      totalReservas: 6,
      ingresosEstimados: 240,
      duracionTotalMinutos: 180,
    },
    {
      servicioId: 'serv-2',
      servicioNombre: 'Barba Pro',
      totalReservas: 4,
      ingresosEstimados: 120,
      duracionTotalMinutos: 80,
    },
  ];

  beforeEach(() => {
    mockRepo = {
      obtenerCitasPorPeriodo: vi.fn().mockResolvedValue(mockCitasPeriodo),
      obtenerServiciosMasSolicitados: vi.fn().mockResolvedValue(mockServiciosFilas),
      contarTotalReservasConsolidadas: vi.fn().mockResolvedValue(10),
    };

    service = new ReportesService(mockRepo as ReportesRepository);
  });

  describe('citasPorPeriodo()', () => {
    it('calcula correctamente el total de citas y agrupa por día', async () => {
      const res = await service.citasPorPeriodo({
        desde: '2026-09-15',
        hasta: '2026-09-16',
        agrupacion: 'dia',
      });

      expect(mockRepo.obtenerCitasPorPeriodo).toHaveBeenCalled();
      expect(res.totalCitas).toBe(7);
      expect(res.citas).toHaveLength(2);
      expect(res.agrupacion).toBe('dia');
      expect(res.citas[0].periodo).toBe('2026-09-15');
      expect(res.citas[0].confirmadas).toBe(2);
    });

    it('soporta agrupación por semana o mes', async () => {
      await service.citasPorPeriodo({
        desde: '2026-09-01',
        hasta: '2026-09-30',
        agrupacion: 'mes',
      });

      expect(mockRepo.obtenerCitasPorPeriodo).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        'mes',
      );
    });

    it('lanza BadRequestException si las fechas son inválidas o desde > hasta', async () => {
      await expect(
        service.citasPorPeriodo({
          desde: '2026-09-30',
          hasta: '2026-09-01',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.citasPorPeriodo({
          desde: 'fecha-invalida',
          hasta: '2026-09-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('serviciosMasSolicitados()', () => {
    it('calcula los porcentajes y ranking de servicios correctamente', async () => {
      const res = await service.serviciosMasSolicitados({
        desde: '2026-09-01',
        hasta: '2026-09-30',
        limite: 5,
      });

      expect(mockRepo.obtenerServiciosMasSolicitados).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        5,
      );
      expect(mockRepo.contarTotalReservasConsolidadas).toHaveBeenCalled();
      expect(res.totalReservasPeriodo).toBe(10);
      expect(res.servicios).toHaveLength(2);

      // serv-1: 6 / 10 = 60.00%
      expect(res.servicios[0].servicioNombre).toBe('Corte Clásico');
      expect(res.servicios[0].totalReservas).toBe(6);
      expect(res.servicios[0].porcentaje).toBe(60);

      // serv-2: 4 / 10 = 40.00%
      expect(res.servicios[1].servicioNombre).toBe('Barba Pro');
      expect(res.servicios[1].totalReservas).toBe(4);
      expect(res.servicios[1].porcentaje).toBe(40);
    });

    it('maneja período sin reservas retornando porcentaje 0 sin dividir por cero', async () => {
      mockRepo.obtenerServiciosMasSolicitados = vi.fn().mockResolvedValue([]);
      mockRepo.contarTotalReservasConsolidadas = vi.fn().mockResolvedValue(0);

      const res = await service.serviciosMasSolicitados({
        desde: '2026-09-01',
        hasta: '2026-09-30',
      });

      expect(res.totalReservasPeriodo).toBe(0);
      expect(res.servicios).toEqual([]);
    });
  });

  describe('tasaNoShow() (T-071, F-37)', () => {
    it('calcula la tasa de inasistencia correctamente sobre el total de citas esperadas', async () => {
      mockRepo.obtenerMetricasNoShow = vi.fn().mockResolvedValue({
        noShow: 2,
        completadas: 6,
        confirmadas: 2,
        totalEsperadas: 10,
      });

      const res = await service.tasaNoShow({
        desde: '2026-09-01',
        hasta: '2026-09-30',
      });

      expect(mockRepo.obtenerMetricasNoShow).toHaveBeenCalled();
      expect(res.totalCitasEsperadas).toBe(10);
      expect(res.totalNoShow).toBe(2);
      expect(res.totalCompletadas).toBe(6);
      expect(res.totalConfirmadas).toBe(2);
      expect(res.tasaNoShow).toBe(20); // (2 / 10) * 100
    });

    it('retorna tasa 0 si no hay citas esperadas', async () => {
      mockRepo.obtenerMetricasNoShow = vi.fn().mockResolvedValue({
        noShow: 0,
        completadas: 0,
        confirmadas: 0,
        totalEsperadas: 0,
      });

      const res = await service.tasaNoShow({
        desde: '2026-09-01',
        hasta: '2026-09-30',
      });

      expect(res.tasaNoShow).toBe(0);
    });
  });

  describe('ocupacionPorPeluquero() (T-071, F-37)', () => {
    it('calcula la ocupación cruzando horario laboral regular y excepciones de cierre', async () => {
      // Peluquero trabaja Lunes a Viernes 09:00 - 17:00 (8h = 480 min por día)
      // Rango de 2 días: 2026-09-14 (Lunes) y 2026-09-15 (Martes)
      // 2026-09-14 tiene horario regular (480 min)
      // 2026-09-15 tiene una excepción de CIERRE global (0 min)
      // Total disponible = 480 min
      // Minutos ocupados = 240 min (4 reservas de 60 min)
      // Tasa esperada = (240 / 480) * 100 = 50.00%

      mockRepo.listarPeluqueros = vi.fn().mockResolvedValue([
        { id: 'p-1', nombre: 'Barbero Pro', activo: true },
      ]);

      mockRepo.obtenerMinutosOcupadosPorPeluquero = vi.fn().mockResolvedValue(
        new Map([['p-1', { minutosOcupados: 240, totalReservas: 4 }]]),
      );

      mockRepo.obtenerHorariosLaborales = vi.fn().mockResolvedValue([
        { peluquero_id: 'p-1', dia_semana: 1, hora_inicio: '09:00', hora_fin: '17:00' }, // Lunes
        { peluquero_id: 'p-1', dia_semana: 2, hora_inicio: '09:00', hora_fin: '17:00' }, // Martes
      ]);

      mockRepo.obtenerExcepcionesRango = vi.fn().mockResolvedValue([
        {
          fecha: '2026-09-15',
          tipo: 'CIERRE',
          peluquero_id: null,
          hora_inicio: null,
          hora_fin: null,
        },
      ]);

      const res = await service.ocupacionPorPeluquero({
        desde: '2026-09-14',
        hasta: '2026-09-15',
      });

      expect(res.totalMinutosDisponibles).toBe(480);
      expect(res.totalMinutosOcupados).toBe(240);
      expect(res.tasaOcupacionPromedio).toBe(50);
      expect(res.peluqueros).toHaveLength(1);
      expect(res.peluqueros[0].minutosDisponibles).toBe(480);
      expect(res.peluqueros[0].minutosOcupados).toBe(240);
      expect(res.peluqueros[0].tasaOcupacion).toBe(50);
    });
  });

  describe('comisionesPorBarbero()', () => {
    it('calcula comisiones por porcentaje y por monto fijo según configuración', async () => {
      mockRepo.listarPeluqueros = vi.fn().mockResolvedValue([
        { id: 'p-1', nombre: 'Carlos', email: 'carlos@sodix.com', activo: true },
        { id: 'p-2', nombre: 'Valeria', email: 'valeria@sodix.com', activo: true },
      ]);

      mockRepo.obtenerProduccionPorPeluquero = vi.fn().mockResolvedValue(
        new Map([
          ['p-1', { citasCompletadas: 2, citasConfirmadas: 1, ingresosGenerados: 150 }],
          ['p-2', { citasCompletadas: 1, citasConfirmadas: 0, ingresosGenerados: 50 }],
        ]),
      );

      // Caso 1: Porcentaje (40%)
      const servicioPct = new ReportesService(mockRepo, {
        obtenerConfiguracionAdmin: vi.fn().mockResolvedValue({
          tipoComisionBarbero: 'PORCENTAJE',
          porcentajeComisionBarbero: 40,
          montoFijoComisionBarbero: 0,
        }),
      } as any);

      const resPct = await servicioPct.comisionesPorBarbero('2026-12-01', '2026-12-31');
      expect(resPct.totales.totalIngresosGenerados).toBe(200);
      expect(resPct.totales.totalAPagarBarberos).toBe(80);
      expect(resPct.totales.gananciaNetaLocal).toBe(120);
      expect(resPct.barberos[0].comisionAPagar).toBe(60);
      expect(resPct.barberos[1].comisionAPagar).toBe(20);

      // Caso 2: Monto fijo (S/ 15 por cita)
      const servicioFijo = new ReportesService(mockRepo, {
        obtenerConfiguracionAdmin: vi.fn().mockResolvedValue({
          tipoComisionBarbero: 'MONTO_FIJO',
          porcentajeComisionBarbero: 0,
          montoFijoComisionBarbero: 15,
        }),
      } as any);

      const resFijo = await servicioFijo.comisionesPorBarbero('2026-12-01', '2026-12-31');
      expect(resFijo.barberos[0].comisionAPagar).toBe(45); // 3 citas * 15
      expect(resFijo.barberos[1].comisionAPagar).toBe(15); // 1 cita * 15
      expect(resFijo.totales.totalAPagarBarberos).toBe(60);
    });
  });
});
