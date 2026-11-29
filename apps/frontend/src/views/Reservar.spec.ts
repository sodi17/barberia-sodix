import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import Reservar from './Reservar.vue';
import CalendarioDisponibilidad from '../components/CalendarioDisponibilidad.vue';
import { useReservaWizardStore } from '../stores/reservaWizard';
import { useAuthStore } from '../stores/auth';

const pushMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
  useRoute: () => ({
    query: {},
    params: {},
  }),
}));

describe('Reservar.vue & Wizard Steps 1-4 with Error Handling (T-037, T-038, T-039, T-040)', () => {
  const serviciosMock = [
    {
      id: 'servicio-1',
      nombre: 'Corte de Cabello Clásico',
      descripcion: 'Corte y lavado',
      duracionMinutos: 30,
      precio: '40.00',
      activo: true,
    },
  ];

  const peluquerosMock = [
    {
      id: 'peluquero-1',
      nombre: 'Carlos Barbero',
      perfil: {
        especialidad: 'Degradados',
        bio: 'Especialista en cortes urbanos',
      },
    },
  ];

  beforeEach(() => {
    setActivePinia(createPinia());
    pushMock.mockClear();
    vi.useFakeTimers();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, opts?: any) => {
        if (url === '/api/servicios') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(serviciosMock),
          });
        }
        if (url === '/api/peluqueros') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(peluquerosMock),
          });
        }
        if (url.startsWith('/api/disponibilidad')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                fecha: '2026-09-07',
                bloques: [
                  {
                    horaInicio: '09:00',
                    horaFin: '09:30',
                    peluquerosDisponibles: ['peluquero-1'],
                  },
                  {
                    horaInicio: '10:00',
                    horaFin: '10:30',
                    peluquerosDisponibles: ['peluquero-1'],
                  },
                ],
              }),
          });
        }
        if (url === '/api/reservas' && opts?.method === 'POST') {
          const expiraEn = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min
          return Promise.resolve({
            ok: true,
            status: 201,
            json: () =>
              Promise.resolve({
                id: 'reserva-uuid-1',
                clienteId: 'cliente-1',
                peluqueroId: 'peluquero-1',
                servicioId: 'servicio-1',
                fechaHoraInicio: '2026-09-07T09:00:00.000Z',
                fechaHoraFin: '2026-09-07T09:30:00.000Z',
                precioSnapshot: '40.00',
                duracionSnapshotMinutos: 30,
                estado: 'PENDIENTE_PAGO',
                expiraEn,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              }),
          });
        }
        return Promise.reject(new Error('URL desconocida'));
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('1. Completing Step 3 calls POST /api/reservas and advances to Step 4 with countdown', async () => {
    const authStore = useAuthStore();
    authStore.user = { id: 'cliente-1', email: 'cliente@test.com', nombre: 'Juan', telefono: null, rol: 'CLIENTE' };

    const wizardStore = useReservaWizardStore();
    const wrapper = mount(Reservar, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
        },
      },
    });

    await flushPromises();

    // Paso 1: Elegir servicio
    wizardStore.seleccionarServicio(serviciosMock[0] as any);
    wizardStore.avanzarPaso();

    // Paso 2: Elegir peluquero
    wizardStore.seleccionarPeluquero({
      id: 'peluquero-1',
      nombre: 'Carlos Barbero',
    });
    wizardStore.avanzarPaso();
    await flushPromises();

    expect(wizardStore.pasoActual).toBe(3);

    // Paso 3: Seleccionar horario
    const slotBtn = wrapper.find('[data-testid="slot-09:00"]');
    await slotBtn.trigger('click');

    // Clic en "Continuar a Confirmación"
    const btnContinuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar a Confirmación'));
    expect(btnContinuar).toBeDefined();
    await btnContinuar!.trigger('click');
    await flushPromises();

    // Debe haber avanzado a Paso 4
    expect(wizardStore.pasoActual).toBe(4);
    expect(wizardStore.reservaCreada?.id).toBe('reserva-uuid-1');

    // Debe mostrar el contador regresivo
    const banner = wrapper.find('[data-testid="banner-contador"]');
    expect(banner.exists()).toBe(true);
    expect(wrapper.find('[data-testid="tiempo-restante"]').text()).toBe('10:00 min');

    // Avanzar 60 segundos
    vi.advanceTimersByTime(60000);
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="tiempo-restante"]').text()).toBe('09:00 min');
  });

  it('2. When countdown timer reaches 0, notifies user and returns to Step 3', async () => {
    const authStore = useAuthStore();
    authStore.user = { id: 'cliente-1', email: 'cliente@test.com', nombre: 'Juan', telefono: null, rol: 'CLIENTE' };

    const wizardStore = useReservaWizardStore();
    wizardStore.seleccionarServicio(serviciosMock[0] as any);
    wizardStore.seleccionarPeluquero({ id: 'peluquero-1', nombre: 'Carlos Barbero' });
    wizardStore.seleccionarFechaHora('2026-09-07T09:00:00.000Z', {
      fecha: '2026-09-07',
      horaInicio: '09:00',
      horaFin: '09:30',
    });

    const expiraEn = new Date(Date.now() + 5000).toISOString(); // 5 segundos
    wizardStore.setReservaCreada({
      id: 'reserva-uuid-1',
      clienteId: 'cliente-1',
      peluqueroId: 'peluquero-1',
      servicioId: 'servicio-1',
      fechaHoraInicio: '2026-09-07T09:00:00.000Z',
      fechaHoraFin: '2026-09-07T09:30:00.000Z',
      precioSnapshot: '40.00',
      duracionSnapshotMinutos: 30,
      estado: 'PENDIENTE_PAGO',
      expiraEn,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    wizardStore.setPaso(4);

    const wrapper = mount(Reservar, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="tiempo-restante"]').text()).toBe('00:05 min');

    // Avanzar 5 segundos -> llega a 0
    vi.advanceTimersByTime(5000);
    await wrapper.vm.$nextTick();

    // Debe mostrar la alerta de expiración
    expect(wrapper.find('[data-testid="alerta-expirada"]').exists()).toBe(true);

    // Esperar redirección automática
    vi.advanceTimersByTime(3000);
    await wrapper.vm.$nextTick();

    expect(wizardStore.pasoActual).toBe(3);
    expect(wizardStore.fechaHoraInicio).toBe('');
  });

  it('3. Redirects to login if user is not authenticated when continuing from Step 3', async () => {
    const authStore = useAuthStore();
    authStore.user = null; // No autenticado

    const wizardStore = useReservaWizardStore();
    wizardStore.seleccionarServicio(serviciosMock[0] as any);
    wizardStore.seleccionarPeluquero({ id: 'peluquero-1', nombre: 'Carlos Barbero' });
    wizardStore.seleccionarFechaHora('2026-09-07T09:00:00.000Z', {
      fecha: '2026-09-07',
      horaInicio: '09:00',
      horaFin: '09:30',
    });
    wizardStore.setPaso(3);

    const wrapper = mount(Reservar, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
        },
      },
    });

    await flushPromises();

    const btnContinuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar a Confirmación'));
    await btnContinuar!.trigger('click');

    expect(pushMock).toHaveBeenCalledWith({
      path: '/login',
      query: { redirect: '/reservar' },
    });
    expect(wizardStore.pasoActual).toBe(3);
  });

  it('4. Handles HORARIO_NO_DISPONIBLE error by staying on Step 3, showing message and clearing slot (T-040)', async () => {
    const authStore = useAuthStore();
    authStore.user = { id: 'cliente-1', email: 'cliente@test.com', nombre: 'Juan', telefono: null, rol: 'CLIENTE' };

    // Simular error 409 HORARIO_NO_DISPONIBLE en POST /api/reservas
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, opts?: any) => {
        if (url === '/api/servicios') {
          return Promise.resolve({ ok: true, json: () => Promise.resolve(serviciosMock) });
        }
        if (url === '/api/peluqueros') {
          return Promise.resolve({ ok: true, json: () => Promise.resolve(peluquerosMock) });
        }
        if (url.startsWith('/api/disponibilidad')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                fecha: '2026-09-07',
                bloques: [
                  { horaInicio: '09:00', horaFin: '09:30', peluquerosDisponibles: ['peluquero-1'] },
                  { horaInicio: '10:00', horaFin: '10:30', peluquerosDisponibles: ['peluquero-1'] },
                ],
              }),
          });
        }
        if (url === '/api/reservas' && opts?.method === 'POST') {
          return Promise.resolve({
            ok: false,
            status: 409,
            json: () =>
              Promise.resolve({
                error: {
                  code: 'HORARIO_NO_DISPONIBLE',
                  message: 'Ese horario se acaba de ocupar. Elige otro para continuar.',
                },
              }),
          });
        }
        return Promise.reject(new Error('URL desconocida'));
      }),
    );

    const wizardStore = useReservaWizardStore();
    wizardStore.seleccionarServicio(serviciosMock[0] as any);
    wizardStore.seleccionarPeluquero({ id: 'peluquero-1', nombre: 'Carlos Barbero' });
    wizardStore.setPaso(3);

    const wrapper = mount(Reservar, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
        },
      },
    });

    await flushPromises();

    // Seleccionar slot 09:00
    const slot09 = wrapper.find('[data-testid="slot-09:00"]');
    await slot09.trigger('click');
    expect(wizardStore.puedeAvanzarPaso3).toBe(true);

    // Click continuar
    const btnContinuar = wrapper.findAll('button').find((b) => b.text().includes('Continuar a Confirmación'));
    await btnContinuar!.trigger('click');
    await flushPromises();

    // Debe permanecer en Paso 3
    expect(wizardStore.pasoActual).toBe(3);
    // Debe haber limpiado el horario conflictivo
    expect(wizardStore.fechaHoraInicio).toBe('');
    expect(wizardStore.puedeAvanzarPaso3).toBe(false);

    // Debe mostrar el mensaje amigable
    const errorBanner = wrapper.find('[data-testid="error-horario-ocupado"]');
    expect(errorBanner.exists()).toBe(true);
    expect(errorBanner.text()).toContain('Ese horario se acaba de ocupar. Elige otro para continuar.');

    // Al seleccionar otro slot (ej. 10:00), el error se limpia
    const slot10 = wrapper.find('[data-testid="slot-10:00"]');
    await slot10.trigger('click');

    expect(wrapper.find('[data-testid="error-horario-ocupado"]').exists()).toBe(false);
    expect(wizardStore.puedeAvanzarPaso3).toBe(true);
  });

  it('5. Renders Step 5 Confirmation Screen with exact real data and hides saldoPendiente when 0 (T-048)', async () => {
    const wizardStore = useReservaWizardStore();
    wizardStore.seleccionarServicio(serviciosMock[0] as any);
    wizardStore.seleccionarPeluquero({
      id: 'peluquero-1',
      nombre: 'Carlos Barbero',
      especialidad: 'Degradados',
    });
    wizardStore.seleccionarFechaHora('2026-09-07T09:00:00.000Z', {
      fecha: '2026-09-07',
      horaInicio: '09:00',
      horaFin: '09:30',
    });
    wizardStore.setReservaCreada({
      id: 'reserva-uuid-100',
      clienteId: 'cliente-1',
      peluqueroId: 'peluquero-1',
      servicioId: 'servicio-1',
      fechaHoraInicio: '2026-09-07T09:00:00.000Z',
      fechaHoraFin: '2026-09-07T09:30:00.000Z',
      precioSnapshot: '40.00',
      duracionSnapshotMinutos: 30,
      estado: 'CONFIRMADA',
      expiraEn: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    wizardStore.setPagoCompletado({
      id: 'pago-uuid-200',
      reservaId: 'reserva-uuid-100',
      estado: 'APROBADO',
      montoAbono: 40.0,
      saldoPendiente: 0.0,
      medioPago: 'TARJETA',
      culqiChargeId: 'chr_test_confirmacion_001',
    });

    const wrapper = mount(Reservar, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
        },
      },
    });

    await flushPromises();

    expect(wizardStore.pasoActual).toBe(5);
    expect(wrapper.find('[data-testid="seccion-confirmacion-final"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="titulo-confirmacion"]').text()).toContain('¡Cita Confirmada Exitosamente!');
    expect(wrapper.find('[data-testid="estado-confirmada"]').text()).toBe('CONFIRMADA');
    expect(wrapper.find('[data-testid="reserva-id-confirmada"]').text()).toBe('reserva-uuid-100');
    expect(wrapper.find('[data-testid="confirmacion-servicio"]').text()).toBe('Corte de Cabello Clásico');
    expect(wrapper.find('[data-testid="confirmacion-peluquero"]').text()).toBe('Carlos Barbero');
    expect(wrapper.find('[data-testid="confirmacion-fecha-hora"]').text()).toBe('2026-09-07');
    expect(wrapper.find('[data-testid="confirmacion-abono"]').text()).toBe('S/ 40.00');

    // CUANDO saldoPendiente === 0, la sección de saldo pendiente DEBE estar completamente oculta
    expect(wrapper.find('[data-testid="seccion-saldo-pendiente"]').exists()).toBe(false);

    // Botón "Ver Mis Reservas" redirige a /mis-reservas
    const btnMisReservas = wrapper.find('[data-testid="btn-ver-mis-reservas"]');
    await btnMisReservas.trigger('click');
    expect(pushMock).toHaveBeenCalledWith('/mis-reservas');

    // Botón "Reservar Otra Cita" reinicia el wizard al Paso 1
    const btnNuevaReserva = wrapper.find('[data-testid="btn-nueva-reserva"]');
    await btnNuevaReserva.trigger('click');
    expect(wizardStore.pasoActual).toBe(1);
    expect(wizardStore.servicioId).toBeNull();
  });

  it('6. Shows saldoPendiente when saldoPendiente > 0 on Step 5 Confirmation Screen (T-048)', async () => {
    const wizardStore = useReservaWizardStore();
    wizardStore.seleccionarServicio(serviciosMock[0] as any);
    wizardStore.seleccionarPeluquero({
      id: 'peluquero-1',
      nombre: 'Carlos Barbero',
      especialidad: 'Degradados',
    });
    wizardStore.seleccionarFechaHora('2026-09-07T09:00:00.000Z', {
      fecha: '2026-09-07',
      horaInicio: '09:00',
      horaFin: '09:30',
    });
    wizardStore.setReservaCreada({
      id: 'reserva-uuid-101',
      clienteId: 'cliente-1',
      peluqueroId: 'peluquero-1',
      servicioId: 'servicio-1',
      fechaHoraInicio: '2026-09-07T09:00:00.000Z',
      fechaHoraFin: '2026-09-07T09:30:00.000Z',
      precioSnapshot: '40.00',
      duracionSnapshotMinutos: 30,
      estado: 'CONFIRMADA',
      expiraEn: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    // Abono parcial (50% = S/ 20.00 abono, S/ 20.00 saldo pendiente)
    wizardStore.setPagoCompletado({
      id: 'pago-uuid-201',
      reservaId: 'reserva-uuid-101',
      estado: 'APROBADO',
      montoAbono: 20.0,
      saldoPendiente: 20.0,
      medioPago: 'TARJETA',
      culqiChargeId: 'chr_test_parcial_002',
    });

    const wrapper = mount(Reservar, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="seccion-saldo-pendiente"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="confirmacion-abono"]').text()).toBe('S/ 20.00');
    expect(wrapper.find('[data-testid="confirmacion-saldo"]').text()).toBe('S/ 20.00');
  });
});
