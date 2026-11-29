import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AdminReservas from './AdminReservas.vue';
import type { AdminReservasResponse } from '@barberia-sodix/shared';

const mockReservasData: AdminReservasResponse = {
  reservas: [
    {
      id: 'res-1111-2222',
      codigo: 'RES-RES-1111',
      fechaHoraInicio: '2026-09-14T10:00:00-05:00',
      fechaHoraFin: '2026-09-14T11:00:00-05:00',
      fechaStr: '2026-09-14',
      horaInicioStr: '10:00',
      horaFinStr: '11:00',
      clienteId: 'cli-1',
      clienteNombre: 'Juan Perez',
      clienteEmail: 'juan@example.com',
      clienteTelefono: '999888777',
      peluqueroId: 'emp-1',
      peluqueroNombre: 'Carlos Estilista',
      peluqueroEmail: 'carlos@sodix.pe',
      servicioId: 'srv-1',
      servicioNombre: 'Corte Clásico',
      duracionMinutos: 60,
      precioSnapshot: 50.0,
      estado: 'CONFIRMADA',
      pago: {
        id: 'pag-1',
        montoAbono: 25.0,
        saldoPendiente: 25.0,
        medioPago: 'TARJETA',
        estado: 'APROBADO',
      },
      createdAt: '2026-09-10T12:00:00-05:00',
    },
    {
      id: 'res-3333-4444',
      codigo: 'RES-RES-3333',
      fechaHoraInicio: '2026-09-15T14:30:00-05:00',
      fechaHoraFin: '2026-09-15T15:30:00-05:00',
      fechaStr: '2026-09-15',
      horaInicioStr: '14:30',
      horaFinStr: '15:30',
      clienteId: 'cli-2',
      clienteNombre: 'Pedro Gomez',
      clienteEmail: 'pedro@example.com',
      clienteTelefono: null,
      peluqueroId: 'emp-2',
      peluqueroNombre: 'Diego Barber',
      peluqueroEmail: 'diego@sodix.pe',
      servicioId: 'srv-2',
      servicioNombre: 'Barba Express',
      duracionMinutos: 30,
      precioSnapshot: 35.0,
      estado: 'PENDIENTE_PAGO',
      createdAt: '2026-09-11T12:00:00-05:00',
    },
  ],
  total: 2,
  pagina: 1,
  limite: 20,
  totalPaginas: 1,
  filtros: {},
  resumen: {
    total: 2,
    pendientes: 1,
    confirmadas: 1,
    completadas: 0,
    canceladas: 0,
    noShow: 0,
    montoTotal: 85.0,
  },
};

const mockPeluqueros = [
  { id: 'emp-1', nombre: 'Carlos Estilista', email: 'carlos@sodix.pe' },
  { id: 'emp-2', nombre: 'Diego Barber', email: 'diego@sodix.pe' },
];

const mountOptions = {
  global: {
    stubs: {
      AppHeader: { template: '<header></header>' },
      AppFooter: { template: '<footer></footer>' },
      RouterLink: { template: '<a><slot /></a>' },
    },
  },
};

describe('AdminReservas.vue (T-065 / F-34 Listado y Búsqueda de Reservas)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function setupFetchMock(response = mockReservasData) {
    return vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/api/admin/reservas')) {
        return {
          ok: true,
          json: async () => response,
        };
      }
      if (url.includes('/api/peluqueros')) {
        return {
          ok: true,
          json: async () => mockPeluqueros,
        };
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ message: 'Not found' }),
      };
    });
  }

  it('1. Debe cargar y renderizar las métricas y la tabla de reservas', async () => {
    vi.stubGlobal('fetch', setupFetchMock());
    const wrapper = mount(AdminReservas, mountOptions);
    await flushPromises();

    expect(wrapper.text()).toContain('Gestión de Reservas');
    expect(wrapper.find('[data-test="metrica-total"]').text()).toBe('2');
    expect(wrapper.find('[data-test="metrica-confirmadas"]').text()).toBe('1');
    expect(wrapper.find('[data-test="metrica-pendientes"]').text()).toBe('1');
    expect(wrapper.find('[data-test="metrica-monto"]').text()).toBe('S/ 85.00');

    // Filas de la tabla
    expect(wrapper.text()).toContain('RES-RES-1111');
    expect(wrapper.text()).toContain('Juan Perez');
    expect(wrapper.text()).toContain('Carlos Estilista');
    expect(wrapper.text()).toContain('Corte Clásico');

    expect(wrapper.text()).toContain('RES-RES-3333');
    expect(wrapper.text()).toContain('Pedro Gomez');
    expect(wrapper.text()).toContain('Diego Barber');
  });

  it('2. Debe enviar filtros al backend al buscar por texto o cambiar estado/barbero/fecha', async () => {
    const fetchMock = setupFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(AdminReservas, mountOptions);
    await flushPromises();

    // Filtro por búsqueda
    const inputBusqueda = wrapper.find('[data-test="input-busqueda"]');
    await inputBusqueda.setValue('Juan');
    const btnBuscar = wrapper.find('[data-test="btn-buscar"]');
    await btnBuscar.trigger('click');
    await flushPromises();

    let lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).toContain('busqueda=Juan');

    // Filtro por estado
    const selectEstado = wrapper.find('[data-test="select-estado"]');
    await selectEstado.setValue('CONFIRMADA');
    await flushPromises();

    lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).toContain('estado=CONFIRMADA');

    // Filtro por peluquero
    const selectPeluquero = wrapper.find('[data-test="select-peluquero"]');
    await selectPeluquero.setValue('emp-1');
    await flushPromises();

    lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).toContain('peluqueroId=emp-1');

    // Filtro por fechas
    const inputDesde = wrapper.find('[data-test="input-fecha-desde"]');
    await inputDesde.setValue('2026-09-01');
    await flushPromises();

    lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).toContain('desde=2026-09-01');

    // Limpiar filtros
    const btnLimpiar = wrapper.find('[data-test="btn-limpiar-filtros"]');
    await btnLimpiar.trigger('click');
    await flushPromises();

    lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).not.toContain('busqueda=Juan');
    expect(lastCall).not.toContain('peluqueroId=emp-1');
  });

  it('3. Debe abrir modal de detalle de reserva y cerrarlo correctamente', async () => {
    vi.stubGlobal('fetch', setupFetchMock());
    const wrapper = mount(AdminReservas, mountOptions);
    await flushPromises();

    const btnDetalle = wrapper.find('[data-test="btn-detalle-res-1111-2222"]');
    expect(btnDetalle.exists()).toBe(true);
    await btnDetalle.trigger('click');

    expect(wrapper.find('[data-test="modal-detalle-reserva"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('Reserva RES-RES-1111');
    expect(wrapper.text()).toContain('Juan Perez');
    expect(wrapper.text()).toContain('juan@example.com');
    expect(wrapper.text()).toContain('999888777');
    expect(wrapper.text()).toContain('TARJETA');

    // Cerrar modal
    const btnCerrar = wrapper.find('[data-test="btn-cerrar-modal"]');
    await btnCerrar.trigger('click');
    expect(wrapper.find('[data-test="modal-detalle-reserva"]').exists()).toBe(false);
  });

  it('4. Debe renderizar estado vacío cuando no hay reservas', async () => {
    vi.stubGlobal('fetch', setupFetchMock({
      reservas: [],
      total: 0,
      pagina: 1,
      limite: 20,
      totalPaginas: 1,
      filtros: {},
      resumen: {
        total: 0,
        pendientes: 0,
        confirmadas: 0,
        completadas: 0,
        canceladas: 0,
        noShow: 0,
        montoTotal: 0,
      },
    }));
    const wrapper = mount(AdminReservas, mountOptions);
    await flushPromises();

    expect(wrapper.find('[data-test="reservas-vacio"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No se encontraron reservas');
  });
});
