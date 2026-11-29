import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import Agenda from './Agenda.vue';

describe('T-053: Agenda.vue Unit Tests (Panel del Peluquero)', () => {
  const agendaMock = {
    fecha: '2026-10-15',
    peluquero: {
      id: 'pel-1',
      nombre: 'Carlos Barbero Pro',
      especialidad: 'Master Barber',
      fotoUrl: null,
    },
    resumen: {
      totalCitas: 2,
      confirmadas: 1,
      completadas: 1,
      canceladas: 0,
      noShow: 0,
    },
    citas: [
      {
        id: 'res-agenda-1',
        fechaHoraInicio: '2026-10-15T15:00:00.000Z',
        fechaHoraFin: '2026-10-15T15:30:00.000Z',
        horaInicio: '10:00',
        horaFin: '10:30',
        duracionMinutos: 30,
        estado: 'CONFIRMADA',
        precioSnapshot: '45.00',
        reprogramadaAt: null,
        cliente: {
          id: 'cli-1',
          nombre: 'Juan Pérez',
          telefono: '987654321',
          email: 'juan@example.com',
        },
        servicio: {
          id: 'serv-1',
          nombre: 'Corte Ejecutivo',
          descripcion: 'Corte con lavado y peinado',
          duracionMinutos: 30,
          precio: '45.00',
        },
        pago: {
          id: 'pago-1',
          estado: 'APROBADO',
          montoAbono: '45.00',
          saldoPendiente: '0.00',
          medioPago: 'YAPE',
          culqiChargeId: 'chr_test_123',
        },
      },
      {
        id: 'res-agenda-2',
        fechaHoraInicio: '2026-10-15T16:00:00.000Z',
        fechaHoraFin: '2026-10-15T16:30:00.000Z',
        horaInicio: '11:00',
        horaFin: '11:30',
        duracionMinutos: 30,
        estado: 'COMPLETADA',
        precioSnapshot: '35.00',
        reprogramadaAt: null,
        cliente: {
          id: 'cli-2',
          nombre: 'Pedro Gómez',
          telefono: '912345678',
          email: 'pedro@example.com',
        },
        servicio: {
          id: 'serv-2',
          nombre: 'Corte Clásico',
          descripcion: 'Corte tradicional',
          duracionMinutos: 30,
          precio: '35.00',
        },
        pago: {
          id: 'pago-2',
          estado: 'APROBADO',
          montoAbono: '20.00',
          saldoPendiente: '15.00',
          medioPago: 'TARJETA',
          culqiChargeId: 'chr_test_456',
        },
      },
    ],
  };

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('1. Renders timeline with daily appointments, summary metrics and client info', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => agendaMock,
      }),
    );

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="titulo-agenda"]').text()).toBe('Mi Agenda');
    expect(wrapper.find('[data-testid="peluquero-nombre-agenda"]').text()).toContain('Carlos Barbero Pro');

    // Métricas del resumen
    expect(wrapper.find('[data-testid="metrica-total"]').text()).toBe('2');
    expect(wrapper.find('[data-testid="metrica-confirmadas"]').text()).toBe('1');
    expect(wrapper.find('[data-testid="metrica-completadas"]').text()).toBe('1');

    // Citas en la línea de tiempo
    expect(wrapper.find('[data-testid="linea-tiempo-agenda"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tarjeta-cita-res-agenda-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="tarjeta-cita-res-agenda-2"]').exists()).toBe(true);

    // Detalle de la cita 1
    const cita1 = wrapper.find('[data-testid="tarjeta-cita-res-agenda-1"]');
    expect(cita1.text()).toContain('Corte Ejecutivo');
    expect(cita1.text()).toContain('Juan Pérez');
    expect(cita1.text()).toContain('987654321');
    expect(cita1.text()).toContain('S/ 45.00');
    expect(cita1.text()).toContain('YAPE');
  });

  it('2. Renders empty state when peluquero has no appointments on the selected date', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          ...agendaMock,
          resumen: { totalCitas: 0, confirmadas: 0, completadas: 0, canceladas: 0, noShow: 0 },
          citas: [],
        }),
      }),
    );

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="vacio-agenda"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="vacio-agenda"]').text()).toContain('Sin citas programadas');
  });

  it('3. Renders error state when endpoint returns 403 or server error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({ error: { message: 'Acceso denegado' } }),
      }),
    );

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="estado-error-agenda"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="estado-error-agenda"]').text()).toContain('No tienes permiso');
  });

  it('4. T-054: Clicking "Completar Cita" executes POST /api/panel/agenda/:id/completar and updates status', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/completar')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            id: 'res-agenda-1',
            estado: 'COMPLETADA',
            mensaje: 'Cita completada con éxito.',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => JSON.parse(JSON.stringify(agendaMock)),
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    const btnCompletar = wrapper.find('[data-testid="btn-completar-res-agenda-1"]');
    expect(btnCompletar.exists()).toBe(true);

    await btnCompletar.trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/panel/agenda/res-agenda-1/completar',
      expect.objectContaining({ method: 'POST' }),
    );

    // Toast de éxito y actualización de métricas
    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('Cita completada con éxito');
    expect(wrapper.find('[data-testid="metrica-completadas"]').text()).toBe('2');
  });

  it('5. T-054: Clicking "No se presentó" executes POST /api/panel/agenda/:id/no-show and updates status', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/no-show')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            id: 'res-agenda-1',
            estado: 'NO_SHOW',
            mensaje: 'Cita marcada como no-show.',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => JSON.parse(JSON.stringify(agendaMock)),
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    const btnNoShow = wrapper.find('[data-testid="btn-no-show-res-agenda-1"]');
    expect(btnNoShow.exists()).toBe(true);

    await btnNoShow.trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/panel/agenda/res-agenda-1/no-show',
      expect.objectContaining({ method: 'POST' }),
    );

    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('No se presentó');
    expect(wrapper.find('[data-testid="metrica-canceladas"]').text()).toBe('1');
  });

  it('6. T-055: Opens "Bloquear Horario" modal and creates a full-day CIERRE block', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/bloqueos')) {
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({
            id: 'bloqueo-123',
            peluqueroId: 'pel-1',
            fecha: '2026-10-15',
            tipo: 'CIERRE',
            horaInicio: null,
            horaFin: null,
            motivo: 'Asuntos personales',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => JSON.parse(JSON.stringify(agendaMock)),
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal
    const btnAbrir = wrapper.find('[data-testid="btn-abrir-bloqueo"]');
    expect(btnAbrir.exists()).toBe(true);
    await btnAbrir.trigger('click');

    expect(wrapper.find('[data-testid="modal-bloqueo"]').exists()).toBe(true);

    // Ajustar fecha
    const inputFecha = wrapper.find('[data-testid="input-bloqueo-fecha"]');
    await inputFecha.setValue('2026-10-15');

    // Llenar motivo
    const inputMotivo = wrapper.find('[data-testid="input-bloqueo-motivo"]');
    await inputMotivo.setValue('Asuntos personales');

    // Enviar formulario (día completo marcado por defecto)
    await wrapper.find('[data-testid="form-bloqueo"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/panel/bloqueos',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: '2026-10-15',
          motivo: 'Asuntos personales',
          fechaFin: null,
          horaInicio: null,
          horaFin: null,
        }),
      }),
    );

    // Modal se cierra y se muestra toast
    expect(wrapper.find('[data-testid="modal-bloqueo"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('Día completo bloqueado con éxito');
  });

  it('7. T-055: Creates a partial HORARIO_ESPECIAL block with specific time range', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/bloqueos')) {
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({
            id: 'bloqueo-456',
            peluqueroId: 'pel-1',
            fecha: '2026-10-15',
            tipo: 'HORARIO_ESPECIAL',
            horaInicio: '10:00:00',
            horaFin: '14:00:00',
            motivo: 'Almuerzo extendido',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => JSON.parse(JSON.stringify(agendaMock)),
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal
    await wrapper.find('[data-testid="btn-abrir-bloqueo"]').trigger('click');

    // Ajustar fecha
    const inputFecha = wrapper.find('[data-testid="input-bloqueo-fecha"]');
    await inputFecha.setValue('2026-10-15');

    // Desmarcar día completo
    const checkboxDiaCompleto = wrapper.find('[data-testid="checkbox-bloqueo-dia-completo"]');
    await checkboxDiaCompleto.setValue(false);

    // Indicar rango de horas
    const inputHoraInicio = wrapper.find('[data-testid="input-bloqueo-hora-inicio"]');
    const inputHoraFin = wrapper.find('[data-testid="input-bloqueo-hora-fin"]');
    await inputHoraInicio.setValue('10:00');
    await inputHoraFin.setValue('14:00');

    // Enviar
    await wrapper.find('[data-testid="form-bloqueo"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/panel/bloqueos',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: '2026-10-15',
          motivo: null,
          fechaFin: null,
          horaInicio: '10:00',
          horaFin: '14:00',
        }),
      }),
    );

    expect(wrapper.find('[data-testid="modal-bloqueo"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('Rango horario bloqueado con éxito');
  });

  it('7.1. T-055: Creates a multi-day range block (vacations / medical leave)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/bloqueos')) {
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({
            id: 'bloqueo-789',
            peluqueroId: 'pel-1',
            fecha: '2026-11-01',
            fechaFin: '2026-11-05',
            diasBloqueados: 5,
            tipo: 'CIERRE',
            horaInicio: null,
            horaFin: null,
            motivo: 'Vacaciones de descanso',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => JSON.parse(JSON.stringify(agendaMock)),
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal
    await wrapper.find('[data-testid="btn-abrir-bloqueo"]').trigger('click');

    // Cambiar a pestaña Rango
    const btnRango = wrapper.find('[data-testid="btn-bloqueo-tipo-rango"]');
    await btnRango.trigger('click');

    // Ingresar fechas de inicio y fin
    const inputFecha = wrapper.find('[data-testid="input-bloqueo-fecha"]');
    const inputFechaFin = wrapper.find('[data-testid="input-bloqueo-fecha-fin"]');
    await inputFecha.setValue('2026-11-01');
    await inputFechaFin.setValue('2026-11-05');

    // Validar preview
    expect(wrapper.find('[data-testid="bloqueo-rango-preview"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bloqueo-rango-preview"]').text()).toContain('5 días consecutivos');

    // Motivo
    await wrapper.find('[data-testid="input-bloqueo-motivo"]').setValue('Vacaciones de descanso');

    // Enviar formulario
    await wrapper.find('[data-testid="form-bloqueo"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/panel/bloqueos',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: '2026-11-01',
          motivo: 'Vacaciones de descanso',
          fechaFin: '2026-11-05',
          horaInicio: null,
          horaFin: null,
        }),
      }),
    );

    expect(wrapper.find('[data-testid="modal-bloqueo"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('Bloqueo de 5 días continuos registrado con éxito');
  });

  it('8. Switches to "Semana" view and displays 7-day columns', async () => {
    const semanaMock = {
      fecha: '2026-10-15',
      fechaInicio: '2026-10-12',
      fechaFin: '2026-10-18',
      vista: 'semana',
      peluquero: agendaMock.peluquero,
      resumen: agendaMock.resumen,
      citas: agendaMock.citas,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => semanaMock,
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    const tabSemana = wrapper.find('[data-testid="tab-vista-semana"]');
    expect(tabSemana.exists()).toBe(true);
    await tabSemana.trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="vista-semana-agenda"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="columna-dia-2026-10-15"]').exists()).toBe(true);
  });

  it('9. Switches to "Mes" view and filters appointments by client search query', async () => {
    const mesMock = {
      fecha: '2026-10-15',
      fechaInicio: '2026-10-01',
      fechaFin: '2026-10-31',
      vista: 'mes',
      peluquero: agendaMock.peluquero,
      resumen: agendaMock.resumen,
      citas: agendaMock.citas,
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mesMock,
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(Agenda, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Cambiar a vista mes
    await wrapper.find('[data-testid="tab-vista-mes"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="vista-mes-agenda"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="cita-mes-res-agenda-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="cita-mes-res-agenda-2"]').exists()).toBe(true);

    // Buscar "Pedro"
    const inputBuscar = wrapper.find('[data-testid="input-buscar-mes"]');
    await inputBuscar.setValue('Pedro');
    await flushPromises();

    // Solo debe verse la cita 2
    expect(wrapper.find('[data-testid="cita-mes-res-agenda-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="cita-mes-res-agenda-2"]').exists()).toBe(true);
  });

  describe('T-077: In-App Notifications (Campana y Badge en Agenda.vue)', () => {
    const notificacionesMock = {
      total: 1,
      ventanaHoras: 48,
      notificaciones: [
        {
          id: 'res-notif-1',
          reservaId: 'res-notif-1',
          codigo: 'RES-NOT1',
          clienteNombre: 'Mario Vargas',
          clienteTelefono: '999888777',
          clienteEmail: 'mario@example.com',
          servicioNombre: 'Corte Clásico',
          servicioDuracionMinutos: 30,
          fechaHoraInicio: '2026-10-16T15:00:00.000Z',
          fechaHoraFin: '2026-10-16T15:30:00.000Z',
          montoAbonado: '35.00',
          confirmadaAt: '2026-10-15T10:00:00.000Z',
        },
      ],
    };

    it('10. Renders notification bell and badge with count when there are unread notifications', async () => {
      localStorage.clear();

      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation((url: string) => {
          if (url.includes('/api/panel/notificaciones')) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => notificacionesMock,
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => agendaMock,
          });
        }),
      );

      const wrapper = mount(Agenda, {
        global: {
          stubs: {
            AppHeader: { template: '<header></header>' },
            RouterLink: { template: '<a><slot /></a>' },
          },
        },
      });

      await flushPromises();

      const btnNotif = wrapper.find('[data-testid="btn-notificaciones"]');
      expect(btnNotif.exists()).toBe(true);

      const badge = wrapper.find('[data-testid="badge-notificaciones-conteo"]');
      expect(badge.exists()).toBe(true);
      expect(badge.text()).toBe('1');
    });

    it('11. Opens notifications panel, displays item details and marks as read on button click', async () => {
      localStorage.clear();

      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation((url: string) => {
          if (url.includes('/api/panel/notificaciones')) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => notificacionesMock,
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => agendaMock,
          });
        }),
      );

      const wrapper = mount(Agenda, {
        global: {
          stubs: {
            AppHeader: { template: '<header></header>' },
            RouterLink: { template: '<a><slot /></a>' },
          },
        },
      });

      await flushPromises();

      // Abrir popover
      await wrapper.find('[data-testid="btn-notificaciones"]').trigger('click');
      await flushPromises();

      const panel = wrapper.find('[data-testid="panel-notificaciones"]');
      expect(panel.exists()).toBe(true);
      expect(panel.text()).toContain('Mario Vargas');
      expect(panel.text()).toContain('Corte Clásico');
      expect(wrapper.find('[data-testid="badge-item-nueva"]').exists()).toBe(true);

      // Clic en "Marcar todo como visto"
      const btnMarcar = wrapper.find('[data-testid="btn-marcar-vistas"]');
      expect(btnMarcar.exists()).toBe(true);
      await btnMarcar.trigger('click');
      await flushPromises();

      // El badge del botón principal debe haber desaparecido o reducido a 0
      expect(wrapper.find('[data-testid="badge-notificaciones-conteo"]').exists()).toBe(false);
      // El badge "NUEVA" en el item ya no debe existir
      expect(wrapper.find('[data-testid="badge-item-nueva"]').exists()).toBe(false);

      // Debe persistir en localStorage
      const stored = localStorage.getItem('sodix_notificaciones_vistas_pel-1');
      expect(stored).toContain('res-notif-1');
    });
  });
});
