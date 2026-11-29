import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import MisReservas from './MisReservas.vue';

describe('T-049: MisReservas.vue Unit Tests', () => {
  const reservasMock = {
    proximas: [
      {
        id: 'res-proxima-1',
        clienteId: 'cliente-1',
        peluqueroId: 'pel-1',
        servicioId: 'serv-1',
        fechaHoraInicio: '2026-09-15T15:00:00.000Z',
        fechaHoraFin: '2026-09-15T15:30:00.000Z',
        estado: 'CONFIRMADA',
        precioSnapshot: '40.00',
        duracionSnapshotMinutos: 30,
        servicio: {
          id: 'serv-1',
          nombre: 'Corte Ejecutivo',
          duracionMinutos: 30,
        },
        peluquero: {
          id: 'pel-1',
          nombre: 'Carlos Barbero',
          especialidad: 'Degradados',
          fotoUrl: undefined,
        },
        pago: {
          id: 'pago-1',
          estado: 'APROBADO',
          montoAbono: '20.00',
          saldoPendiente: '20.00',
          medioPago: 'TARJETA',
          culqiChargeId: 'chr_test_123',
        },
      },
    ],
    historial: [
      {
        id: 'res-historial-1',
        clienteId: 'cliente-1',
        peluqueroId: 'pel-1',
        servicioId: 'serv-1',
        fechaHoraInicio: '2026-08-01T10:00:00.000Z',
        fechaHoraFin: '2026-08-01T10:30:00.000Z',
        estado: 'COMPLETADA',
        precioSnapshot: '40.00',
        duracionSnapshotMinutos: 30,
        servicio: {
          id: 'serv-1',
          nombre: 'Corte Clásico',
          duracionMinutos: 30,
        },
        peluquero: {
          id: 'pel-1',
          nombre: 'Carlos Barbero',
          especialidad: 'Degradados',
        },
        pago: {
          id: 'pago-2',
          estado: 'APROBADO',
          montoAbono: '40.00',
          saldoPendiente: '0.00',
          medioPago: 'TARJETA',
        },
      },
    ],
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-14T10:00:00.000Z'));
    setActivePinia(createPinia());
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/reservas/mias') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(reservasMock),
          });
        }
        return Promise.reject(new Error('URL desconocida'));
      }),
    );
  });

  it('fetches and displays upcoming reservations with service, barber, badge and payment detail', async () => {
    const wrapper = mount(MisReservas, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="titulo-mis-reservas"]').text()).toBe('Mis Reservas');
    expect(wrapper.find('[data-testid="contador-proximas"]').text()).toBe('1');
    expect(wrapper.find('[data-testid="contador-historial"]').text()).toBe('1');

    // Tarjeta próxima
    const tarjeta = wrapper.find('[data-testid="tarjeta-reserva-res-proxima-1"]');
    expect(tarjeta.exists()).toBe(true);
    expect(tarjeta.find('[data-testid="reserva-servicio-nombre"]').text()).toBe('Corte Ejecutivo');
    expect(tarjeta.find('[data-testid="reserva-peluquero-nombre"]').text()).toBe('Carlos Barbero');
    expect(tarjeta.find('[data-testid="badge-estado-confirmada"]').text()).toBe('Confirmada');
    expect(tarjeta.find('[data-testid="reserva-abono"]').text()).toBe('S/ 20.00');
    expect(tarjeta.find('[data-testid="reserva-saldo-pendiente"]').text()).toContain('S/ 20.00');

    // Botones de acción (RN-05 dentro de plazo)
    expect(tarjeta.find('[data-testid="btn-reprogramar-res-proxima-1"]').exists()).toBe(true);
    expect(tarjeta.find('[data-testid="btn-cancelar-res-proxima-1"]').exists()).toBe(true);
  });

  it('renders warning message instead of action buttons when appointment is less than 2 hours away', async () => {
    // Cita que inicia en 30 minutos desde ahora
    const fechaProximaInminente = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            proximas: [
              {
                ...reservasMock.proximas[0],
                id: 'res-inminente-1',
                fechaHoraInicio: fechaProximaInminente,
              },
            ],
            historial: [],
          }),
      }),
    );

    const wrapper = mount(MisReservas, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="btn-cancelar-res-inminente-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="btn-reprogramar-res-inminente-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="aviso-plazo-res-inminente-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="aviso-plazo-res-inminente-1"]').text()).toContain('contáctanos al local');
  });

  it('switches to Historial tab and displays completed appointments', async () => {
    const wrapper = mount(MisReservas, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Clic en tab Historial
    const tabHistorial = wrapper.find('[data-testid="tab-historial"]');
    await tabHistorial.trigger('click');

    expect(wrapper.find('[data-testid="lista-historial"]').exists()).toBe(true);
    const tarjetaHistorial = wrapper.find('[data-testid="tarjeta-historial-res-historial-1"]');
    expect(tarjetaHistorial.exists()).toBe(true);
    expect(tarjetaHistorial.text()).toContain('Corte Clásico');
    expect(tarjetaHistorial.find('[data-testid="badge-estado-completada"]').text()).toBe('Completada');
  });

  it('renders cancellation tags (reembolso vs expirada sin pago) in Historial tab', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            proximas: [],
            historial: [
              {
                ...reservasMock.historial[0]!,
                id: 'res-cancelada-reembolsada',
                estado: 'CANCELADA',
                pago: {
                  ...(reservasMock.historial[0]?.pago || {}),
                  estado: 'REEMBOLSADO',
                  montoAbono: '40.00',
                },
              },
              {
                ...reservasMock.historial[0]!,
                id: 'res-cancelada-expirada',
                estado: 'CANCELADA',
                pago: null,
              },
            ],
          }),
      }),
    );

    const wrapper = mount(MisReservas, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Cambiar a pestaña Historial
    await wrapper.find('[data-testid="tab-historial"]').trigger('click');

    expect(wrapper.find('[data-testid="tag-reembolsado-res-cancelada-reembolsada"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tag-reembolsado-res-cancelada-reembolsada"]').text()).toContain('Reembolso S/ 40.00');

    expect(wrapper.find('[data-testid="tag-expirada-res-cancelada-expirada"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tag-expirada-res-cancelada-expirada"]').text()).toContain('Expirada por falta de pago');
  });

  it('renders empty state when there are no upcoming reservations', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ proximas: [], historial: [] }),
      }),
    );

    const wrapper = mount(MisReservas, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="vacio-proximas"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="vacio-proximas"]').text()).toContain('No tienes citas programadas');
  });

  it('filters reservations by search keyword across service and barber name', async () => {
    const wrapper = mount(MisReservas, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Buscar "Inexistente"
    const inputBusqueda = wrapper.find('[data-testid="input-busqueda-reservas"]');
    await inputBusqueda.setValue('Inexistente');

    expect(wrapper.find('[data-testid="sin-resultados-proximas"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tarjeta-reserva-res-proxima-1"]').exists()).toBe(false);

    // Limpiar búsqueda
    await wrapper.find('[data-testid="btn-limpiar-busqueda"]').trigger('click');
    expect(wrapper.find('[data-testid="tarjeta-reserva-res-proxima-1"]').exists()).toBe(true);

    // Buscar "Carlos"
    await inputBusqueda.setValue('carlos');
    expect(wrapper.find('[data-testid="tarjeta-reserva-res-proxima-1"]').exists()).toBe(true);
  });

  it('filters historial tab using filter chips (Completadas, Canceladas, Todos)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            proximas: [],
            historial: [
              {
                ...reservasMock.historial[0]!,
                id: 'res-comp-1',
                estado: 'COMPLETADA',
              },
              {
                ...reservasMock.historial[0]!,
                id: 'res-canc-1',
                estado: 'CANCELADA',
                pago: null,
              },
            ],
          }),
      }),
    );

    const wrapper = mount(MisReservas, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    await wrapper.find('[data-testid="tab-historial"]').trigger('click');

    // Inicialmente Todos (2)
    expect(wrapper.find('[data-testid="tarjeta-historial-res-comp-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tarjeta-historial-res-canc-1"]').exists()).toBe(true);

    // Filtrar Completadas
    await wrapper.find('[data-testid="filtro-historial-completadas"]').trigger('click');
    expect(wrapper.find('[data-testid="tarjeta-historial-res-comp-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tarjeta-historial-res-canc-1"]').exists()).toBe(false);

    // Filtrar Canceladas
    await wrapper.find('[data-testid="filtro-historial-canceladas"]').trigger('click');
    expect(wrapper.find('[data-testid="tarjeta-historial-res-comp-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="tarjeta-historial-res-canc-1"]').exists()).toBe(true);

    // Filtrar Todos
    await wrapper.find('[data-testid="filtro-historial-todos"]').trigger('click');
    expect(wrapper.find('[data-testid="tarjeta-historial-res-comp-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tarjeta-historial-res-canc-1"]').exists()).toBe(true);
  });
});
