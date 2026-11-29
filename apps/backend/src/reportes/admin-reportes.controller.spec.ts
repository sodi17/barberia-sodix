import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminReportesController } from './admin-reportes.controller';
import { ReportesService } from './reportes.service';

describe('AdminReportesController (T-072, F-37)', () => {
  let controller: AdminReportesController;
  let mockService: Partial<Record<keyof ReportesService, any>>;

  beforeEach(() => {
    mockService = {
      citasPorPeriodo: vi.fn().mockResolvedValue({
        agrupacion: 'dia',
        desde: '2026-09-01',
        hasta: '2026-09-30',
        totalCitas: 25,
        citas: [],
      }),
      serviciosMasSolicitados: vi.fn().mockResolvedValue({
        desde: '2026-09-01',
        hasta: '2026-09-30',
        totalReservasPeriodo: 20,
        servicios: [
          {
            servicioId: 's-1',
            servicioNombre: 'Corte Clásico',
            totalReservas: 15,
            ingresosEstimados: 600,
            duracionTotalMinutos: 450,
            porcentaje: 75,
          },
          {
            servicioId: 's-2',
            servicioNombre: 'Barba',
            totalReservas: 5,
            ingresosEstimados: 150,
            duracionTotalMinutos: 100,
            porcentaje: 25,
          },
        ],
      }),
      tasaNoShow: vi.fn().mockResolvedValue({
        desde: '2026-09-01',
        hasta: '2026-09-30',
        totalCitasEsperadas: 20,
        totalNoShow: 2,
        totalCompletadas: 16,
        totalConfirmadas: 2,
        tasaNoShow: 10,
      }),
      ocupacionPorPeluquero: vi.fn().mockResolvedValue({
        desde: '2026-09-01',
        hasta: '2026-09-30',
        totalMinutosDisponibles: 1920,
        totalMinutosOcupados: 550,
        tasaOcupacionPromedio: 28.65,
        peluqueros: [],
      }),
    };

    controller = new AdminReportesController(mockService as ReportesService);
  });

  it('orquesta los 4 reportes y consolida los KPIs globales', async () => {
    const res = await controller.obtenerReportes({
      desde: '2026-09-01',
      hasta: '2026-09-30',
      agrupacion: 'dia',
    });

    expect(mockService.citasPorPeriodo).toHaveBeenCalledWith({
      desde: '2026-09-01',
      hasta: '2026-09-30',
      agrupacion: 'dia',
    });
    expect(mockService.serviciosMasSolicitados).toHaveBeenCalled();
    expect(mockService.tasaNoShow).toHaveBeenCalled();
    expect(mockService.ocupacionPorPeluquero).toHaveBeenCalled();

    expect(res.kpis).toEqual({
      totalCitas: 25,
      ingresosEstimados: 750, // 600 + 150
      tasaNoShow: 10,
      ocupacionPromedio: 28.65,
    });
    expect(res.serviciosMasSolicitados.servicios).toHaveLength(2);
  });
});
