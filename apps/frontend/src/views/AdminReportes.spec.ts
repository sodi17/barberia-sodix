import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import AdminReportes from './AdminReportes.vue';

describe('AdminReportes.vue (T-072, F-37)', () => {
  const mockReportes = {
    desde: '2026-09-01',
    hasta: '2026-09-30',
    kpis: {
      totalCitas: 45,
      ingresosEstimados: 1850,
      tasaNoShow: 6.67,
      ocupacionPromedio: 58.4,
    },
    citasPorPeriodo: {
      agrupacion: 'dia',
      desde: '2026-09-01',
      hasta: '2026-09-30',
      totalCitas: 45,
      citas: [
        {
          periodo: '2026-09-15',
          total: 10,
          confirmadas: 4,
          completadas: 5,
          canceladas: 1,
          noShow: 0,
        },
      ],
    },
    serviciosMasSolicitados: {
      desde: '2026-09-01',
      hasta: '2026-09-30',
      totalReservasPeriodo: 40,
      servicios: [
        {
          servicioId: 'serv-1',
          servicioNombre: 'Corte Clásico',
          totalReservas: 25,
          ingresosEstimados: 1000,
          duracionTotalMinutos: 750,
          porcentaje: 62.5,
        },
      ],
    },
    tasaNoShow: {
      desde: '2026-09-01',
      hasta: '2026-09-30',
      totalCitasEsperadas: 45,
      totalNoShow: 3,
      totalCompletadas: 38,
      totalConfirmadas: 4,
      tasaNoShow: 6.67,
    },
    ocupacionPeluqueros: {
      desde: '2026-09-01',
      hasta: '2026-09-30',
      totalMinutosDisponibles: 4800,
      totalMinutosOcupados: 2800,
      tasaOcupacionPromedio: 58.4,
      peluqueros: [
        {
          peluqueroId: 'pel-1',
          peluqueroNombre: 'Carlos Barbero',
          minutosDisponibles: 4800,
          minutosOcupados: 2800,
          totalReservas: 45,
          tasaOcupacion: 58.4,
        },
      ],
    },
  };

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockReportes,
      }),
    );
  });

  it('renderiza correctamente el título de la vista y las tarjetas de KPIs', async () => {
    const wrapper = mount(AdminReportes);

    // Esperar resolución de promesas en onMounted
    await new Promise((r) => setTimeout(r, 50));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="reportes-title"]').text()).toContain(
      'Reportes y Estadísticas',
    );
    expect(wrapper.find('[data-testid="kpi-total-citas"]').text()).toBe('45');
    expect(wrapper.find('[data-testid="kpi-ingresos-estimados"]').text()).toContain(
      '1850.00',
    );
    expect(wrapper.find('[data-testid="kpi-tasa-noshow"]').text()).toContain(
      '6.67%',
    );
    expect(wrapper.find('[data-testid="kpi-ocupacion-promedio"]').text()).toContain(
      '58.40%',
    );
  });

  it('muestra el ranking de servicios y la ocupación del equipo', async () => {
    const wrapper = mount(AdminReportes);

    await new Promise((r) => setTimeout(r, 50));
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Corte Clásico');
    expect(wrapper.text()).toContain('62.5%');
    expect(wrapper.text()).toContain('Carlos Barbero');
    expect(wrapper.text()).toContain('58.4%');
  });
});
