import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AdminCalendario from './AdminCalendario.vue';
import type { AdminCalendarioResponse } from '@barberia-sodix/shared';

const mockCalendarioData: AdminCalendarioResponse = {
  fechaInicio: '2026-09-14',
  fechaFin: '2026-09-20',
  fechaRef: '2026-09-14',
  vista: 'semana',
  peluqueros: [
    {
      id: 'emp-1',
      nombre: 'Carlos Estilista',
      email: 'carlos@sodix.pe',
      telefono: '999111222',
      especialidad: 'Cortes Clásicos',
      fotoUrl: null,
      activo: true,
    },
    {
      id: 'emp-2',
      nombre: 'Diego Barber',
      email: 'diego@sodix.pe',
      telefono: '999333444',
      especialidad: 'Degradados y Barba',
      fotoUrl: null,
      activo: true,
    },
  ],
  reservas: [
    {
      id: 'res-1',
      clienteId: 'cli-1',
      clienteNombre: 'Juan Perez',
      clienteEmail: 'juan@example.com',
      clienteTelefono: '999888777',
      peluqueroId: 'emp-1',
      peluqueroNombre: 'Carlos Estilista',
      servicioId: 'srv-1',
      servicioNombre: 'Corte Clásico',
      fechaHoraInicio: '2026-09-14T10:00:00-05:00',
      fechaHoraFin: '2026-09-14T11:00:00-05:00',
      precioSnapshot: 50.0,
      duracionSnapshotMinutos: 60,
      estado: 'CONFIRMADA',
      pago: {
        id: 'pag-1',
        montoAbono: 50.0,
        saldoPendiente: 0,
        medioPago: 'CULQI_CARD',
        estado: 'COMPLETADO',
      },
    },
    {
      id: 'res-2',
      clienteId: 'cli-2',
      clienteNombre: 'Pedro Ramirez',
      clienteEmail: 'pedro@example.com',
      clienteTelefono: '988777666',
      peluqueroId: 'emp-2',
      peluqueroNombre: 'Diego Barber',
      servicioId: 'srv-2',
      servicioNombre: 'Barba Express',
      fechaHoraInicio: '2026-09-14T11:30:00-05:00',
      fechaHoraFin: '2026-09-14T12:30:00-05:00',
      precioSnapshot: 35.0,
      duracionSnapshotMinutos: 60,
      estado: 'PENDIENTE_PAGO',
    },
  ],
  excepciones: [
    {
      id: 'exc-1',
      peluqueroId: 'emp-2',
      fecha: '2026-09-15',
      tipo: 'CIERRE',
      horaInicio: null,
      horaFin: null,
      motivo: 'Capacitación',
    },
  ],
  horariosLaborales: [
    {
      peluqueroId: 'emp-1',
      diaSemana: 1,
      horaInicio: '09:00',
      horaFin: '18:00',
    },
    {
      peluqueroId: 'emp-2',
      diaSemana: 1,
      horaInicio: '10:00',
      horaFin: '19:00',
    },
  ],
  resumen: {
    totalReservas: 2,
    confirmadas: 1,
    completadas: 0,
    canceladas: 0,
    noShow: 0,
    ingresosTotales: 85.0,
  },
};

const mountOptions = {
  global: {
    stubs: {
      AppHeader: { template: '<header></header>' },
      AppFooter: { template: '<footer></footer>' },
      RouterLink: { template: '<a><slot /></a>' },
    },
  },
};

describe('AdminCalendario.vue (T-063 / T-064 Calendario Maestro y Vista Mobile)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-14T10:00:00.000Z'));
    vi.restoreAllMocks();
  });

  function setupFetchMock(response = mockCalendarioData) {
    return vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/api/admin/calendario')) {
        return {
          ok: true,
          json: async () => response,
        };
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ message: 'Not found' }),
      };
    });
  }

  it('debe cargar y renderizar las métricas y columnas de barberos', async () => {
    vi.stubGlobal('fetch', setupFetchMock());
    const wrapper = mount(AdminCalendario, mountOptions);
    await flushPromises();

    expect(wrapper.text()).toContain('Calendario Maestro');
    expect(wrapper.text()).toContain('Carlos Estilista');
    expect(wrapper.text()).toContain('Diego Barber');

    // Métricas en el header
    expect(wrapper.text()).toContain('2'); // Total reservas
    expect(wrapper.text()).toContain('S/ 85.00'); // Ingresos estimados
  });

  it('debe renderizar las reservas en las columnas de sus respectivos peluqueros', async () => {
    vi.stubGlobal('fetch', setupFetchMock());
    const wrapper = mount(AdminCalendario, mountOptions);
    await flushPromises();

    // Reserva de Carlos
    expect(wrapper.text()).toContain('Juan Perez');
    expect(wrapper.text()).toContain('Corte Clásico');
    expect(wrapper.text()).toContain('CONFIRMADA');

    // Reserva de Diego
    expect(wrapper.text()).toContain('Pedro Ramirez');
    expect(wrapper.text()).toContain('Barba Express');
    expect(wrapper.text()).toContain('PENDIENTE');
  });

  it('debe abrir el modal con el detalle completo al hacer clic en una reserva', async () => {
    vi.stubGlobal('fetch', setupFetchMock());
    const wrapper = mount(AdminCalendario, mountOptions);
    await flushPromises();

    const card = wrapper.find('[data-test="reserva-card-res-1"]');
    expect(card.exists()).toBe(true);
    await card.trigger('click');

    // Verificar contenido del modal
    expect(wrapper.text()).toContain('Detalle de Reserva res-1');
    expect(wrapper.text()).toContain('Juan Perez');
    expect(wrapper.text()).toContain('juan@example.com');
    expect(wrapper.text()).toContain('999888777');
    expect(wrapper.text()).toContain('CULQI_CARD');

    // Cerrar modal
    const closeBtn = wrapper.find('[data-test="close-modal-btn"]');
    await closeBtn.trigger('click');
    expect(wrapper.text()).not.toContain('Detalle de Reserva res-1');
  });

  it('debe permitir navegar hacia semana anterior, siguiente y hoy', async () => {
    const fetchMock = setupFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(AdminCalendario, mountOptions);
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Botón siguiente
    const nextBtn = wrapper.find('[data-test="btn-siguiente"]');
    await nextBtn.trigger('click');
    await flushPromises();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Botón anterior
    const prevBtn = wrapper.find('[data-test="btn-anterior"]');
    await prevBtn.trigger('click');
    await flushPromises();
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Botón hoy
    const hoyBtn = wrapper.find('[data-test="btn-hoy"]');
    await hoyBtn.trigger('click');
    await flushPromises();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('debe permitir filtrar por un peluquero específico', async () => {
    const fetchMock = setupFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(AdminCalendario, mountOptions);
    await flushPromises();

    const selectPeluquero = wrapper.find('[data-test="select-peluquero"]');
    expect(selectPeluquero.exists()).toBe(true);

    await selectPeluquero.setValue('emp-1');
    await flushPromises();

    // Confirmar que fetch fue llamado con peluqueroId=emp-1
    const lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).toContain('peluqueroId=emp-1');
  });

  it('debe cambiar de vista (semana / dia / mes)', async () => {
    const fetchMock = setupFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(AdminCalendario, mountOptions);
    await flushPromises();

    const btnDia = wrapper.find('[data-test="btn-vista-dia"]');
    await btnDia.trigger('click');
    await flushPromises();

    let lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).toContain('vista=dia');

    const btnMes = wrapper.find('[data-test="btn-vista-mes"]');
    await btnMes.trigger('click');
    await flushPromises();

    lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] as string;
    expect(lastCall).toContain('vista=mes');
  });

  // T-064: Pruebas de la vista Mobile
  it('T-064: debe renderizar selector mobile de peluqueros y permitir alternar el barbero activo', async () => {
    vi.stubGlobal('fetch', setupFetchMock());
    const wrapper = mount(AdminCalendario, mountOptions);
    await flushPromises();

    // Verificar presencia de la vista mobile
    const mobileContainer = wrapper.find('[data-test="vista-mobile-calendario"]');
    expect(mobileContainer.exists()).toBe(true);

    const mobileBarberSelector = wrapper.find('[data-test="mobile-barber-selector"]');
    expect(mobileBarberSelector.exists()).toBe(true);

    // Por defecto el primer barbero (Carlos Estilista) está activo
    const mobileTimeline = wrapper.find('[data-test="mobile-timeline-peluquero"]');
    expect(mobileTimeline.exists()).toBe(true);
    expect(mobileTimeline.text()).toContain('Carlos Estilista');
    expect(mobileTimeline.text()).toContain('Juan Perez'); // Su cita

    // Hacer clic en el tab del segundo barbero (Diego Barber)
    const tabDiego = wrapper.find('[data-test="mobile-tab-peluquero-emp-2"]');
    expect(tabDiego.exists()).toBe(true);
    await tabDiego.trigger('click');

    // Ahora la línea de tiempo mobile muestra a Diego Barber
    expect(wrapper.find('[data-test="mobile-timeline-peluquero"]').text()).toContain('Diego Barber');
  });
});
