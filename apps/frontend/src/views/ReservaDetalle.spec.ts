import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import ReservaDetalle from './ReservaDetalle.vue';

const mockParams = { id: 'res-test-uuid-1234' };

vi.mock('vue-router', async () => {
  const actual = await vi.importActual('vue-router');
  return {
    ...actual,
    useRoute: () => ({
      params: mockParams,
    }),
  };
});

describe('T-050: ReservaDetalle.vue Unit Tests', () => {
  const detalleMock = {
    id: 'res-test-uuid-1234',
    clienteId: 'cliente-1',
    peluqueroId: 'pel-1',
    servicioId: 'serv-1',
    fechaHoraInicio: '2026-09-15T15:00:00.000Z',
    fechaHoraFin: '2026-09-15T15:30:00.000Z',
    estado: 'CONFIRMADA',
    precioSnapshot: '45.00',
    duracionSnapshotMinutos: 30,
    servicio: {
      id: 'serv-1',
      nombre: 'Corte Ejecutivo VIP',
      descripcion: 'Corte a tijera y perfilado de barba',
      duracionMinutos: 30,
    },
    peluquero: {
      id: 'pel-1',
      nombre: 'Marco Estilista',
      especialidad: 'Especialista en Barba',
      fotoUrl: undefined,
    },
    pago: {
      id: 'pago-1',
      estado: 'APROBADO',
      montoAbono: '25.00',
      saldoPendiente: '20.00',
      medioPago: 'TARJETA',
      culqiChargeId: 'chr_test_vip_999',
    },
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-14T10:00:00.000Z'));
    setActivePinia(createPinia());
  });

  it('renders complete reservation and payment details correctly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(detalleMock),
      }),
    );

    const wrapper = mount(ReservaDetalle, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="reserva-id-tag"]').text()).toBe('#RES-TEST');
    expect(wrapper.find('[data-testid="reserva-servicio-nombre"]').text()).toBe('Corte Ejecutivo VIP');
    expect(wrapper.find('[data-testid="reserva-peluquero-nombre"]').text()).toBe('Marco Estilista');
    expect(wrapper.find('[data-testid="reserva-precio-total"]').text()).toBe('S/ 45.00');

    // Comprobante de pago (F-17)
    expect(wrapper.find('[data-testid="pago-monto-abono"]').text()).toBe('S/ 25.00');
    expect(wrapper.find('[data-testid="pago-saldo-pendiente"]').text()).toBe('S/ 20.00');
    expect(wrapper.find('[data-testid="pago-medio"]').text()).toBe('TARJETA');
    expect(wrapper.find('[data-testid="pago-culqi-id"]').text()).toBe('chr_test_vip_999');
    expect(wrapper.find('[data-testid="pago-estado-badge"]').text()).toBe('APROBADO');

    // Botones de Gestión de Cita (T-051 / T-052)
    expect(wrapper.find('[data-testid="btn-reprogramar-detalle"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="btn-cancelar-detalle"]').exists()).toBe(true);
  });

  it('renders warning notice instead of buttons when within 2 hours of appointment start', async () => {
    const fechaInminente = new Date(Date.now() + 45 * 60 * 1000).toISOString();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ ...detalleMock, fechaHoraInicio: fechaInminente }),
      }),
    );

    const wrapper = mount(ReservaDetalle, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="btn-reprogramar-detalle"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="btn-cancelar-detalle"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="aviso-plazo-detalle"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="aviso-plazo-detalle"]').text()).toContain('Faltan menos de 2 horas');
  });

  it('handles reservation with no payment record (pago: null) without crashing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ ...detalleMock, pago: null, estado: 'PENDIENTE_PAGO' }),
      }),
    );

    const wrapper = mount(ReservaDetalle, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="contenedor-detalle-reserva"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="sin-pago-mensaje"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="sin-pago-mensaje"]').text()).toContain('No se encontró registro de pago');
  });

  it('renders error state when 403 Forbidden (IDOR unauthorized access)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: () => Promise.resolve({ error: { code: 'NO_AUTORIZADO', message: 'No tienes permiso' } }),
      }),
    );

    const wrapper = mount(ReservaDetalle, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="estado-error"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="error-titulo"]').text()).toBe('Acceso Denegado');
    expect(wrapper.find('[data-testid="contenedor-detalle-reserva"]').exists()).toBe(false);
  });

  it('renders cancellation reason banner when reservation is CANCELADA', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            ...detalleMock,
            estado: 'CANCELADA',
            pago: {
              ...detalleMock.pago,
              estado: 'REEMBOLSADO',
            },
          }),
      }),
    );

    const wrapper = mount(ReservaDetalle, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="banner-reserva-cancelada-motivo"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="banner-reserva-cancelada-motivo"]').text()).toContain('Cita Cancelada con Reembolso');
  });

  it('renders "Servicio Finalizado" card with re-book button when appointment is past or completed', async () => {
    const fechaPasada = '2026-08-01T10:00:00.000Z';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            ...detalleMock,
            fechaHoraInicio: fechaPasada,
            fechaHoraFin: '2026-08-01T10:30:00.000Z',
            estado: 'COMPLETADA',
          }),
      }),
    );

    const wrapper = mount(ReservaDetalle, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="seccion-acciones-cita"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="aviso-plazo-detalle"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="seccion-servicio-realizado"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="seccion-servicio-realizado"]').text()).toContain('Servicio Finalizado');
    expect(wrapper.find('[data-testid="btn-volver-reservar-detalle"]').exists()).toBe(true);
  });
});
