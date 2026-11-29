import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CalendarioDisponibilidad from './CalendarioDisponibilidad.vue';

describe('CalendarioDisponibilidad.vue Component Unit Tests', () => {
  const servicioIdMock = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
  const peluqueroIdMock = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

  const bloquesMock = [
    {
      horaInicio: '09:00',
      horaFin: '09:30',
      peluquerosDisponibles: [peluqueroIdMock],
    },
    {
      horaInicio: '09:30',
      horaFin: '10:00',
      peluquerosDisponibles: [peluqueroIdMock],
    },
    {
      horaInicio: '14:00',
      horaFin: '14:30',
      peluquerosDisponibles: [peluqueroIdMock],
    },
    {
      horaInicio: '14:30',
      horaFin: '15:00',
      peluquerosDisponibles: [peluqueroIdMock],
    },
  ];

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          fecha: '2026-09-07',
          servicioId: servicioIdMock,
          peluqueroId: peluqueroIdMock,
          bloques: bloquesMock,
        }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders monthly calendar header, days of week and date label', async () => {
    const wrapper = mount(CalendarioDisponibilidad, {
      props: {
        servicioId: servicioIdMock,
        peluqueroId: peluqueroIdMock,
        modelValue: '2026-09-07',
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="mes-anio-label"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="grilla-dias"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('Horarios Disponibles');
  });

  it('fetches availability from /api/disponibilidad on mount and renders morning and afternoon slots', async () => {
    const wrapper = mount(CalendarioDisponibilidad, {
      props: {
        servicioId: servicioIdMock,
        peluqueroId: peluqueroIdMock,
        modelValue: '2026-09-07',
      },
    });

    await flushPromises();

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining(`/api/disponibilidad?servicioId=${servicioIdMock}&fecha=2026-09-07&peluqueroId=${peluqueroIdMock}`),
    );

    expect(wrapper.text()).toContain('Mañana');
    expect(wrapper.text()).toContain('Tarde');
    expect(wrapper.find('[data-testid="slot-09:00"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="slot-09:30"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="slot-14:00"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="slot-14:30"]').exists()).toBe(true);
  });

  it('emits select-slot event when a time slot button is clicked', async () => {
    const wrapper = mount(CalendarioDisponibilidad, {
      props: {
        servicioId: servicioIdMock,
        peluqueroId: peluqueroIdMock,
        modelValue: '2026-09-07',
      },
    });

    await flushPromises();

    const btnSlot = wrapper.find('[data-testid="slot-09:00"]');
    await btnSlot.trigger('click');

    expect(wrapper.emitted('select-slot')).toBeTruthy();
    const selectSlotEvents = wrapper.emitted('select-slot');
    expect(selectSlotEvents?.[0]?.[0]).toEqual({
      fecha: '2026-09-07',
      horaInicio: '09:00',
      horaFin: '09:30',
      peluqueroId: peluqueroIdMock,
      peluquerosDisponibles: [peluqueroIdMock],
    });
  });

  it('emits update:modelValue and re-fetches availability when clicking another valid date', async () => {
    const wrapper = mount(CalendarioDisponibilidad, {
      props: {
        servicioId: servicioIdMock,
        modelValue: '2026-09-07',
      },
    });

    await flushPromises();

    // Buscar un botón de día habilitado
    const botonesHabilitados = wrapper
      .findAll('button[data-date]')
      .filter((b) => (b.element as HTMLButtonElement).disabled === false);

    expect(botonesHabilitados.length).toBeGreaterThan(0);
    const boton = botonesHabilitados[botonesHabilitados.length - 1]; // Elegir el último día habilitado del mes
    expect(boton).toBeDefined();
    if (!boton) return;

    const fechaNueva = boton.attributes('data-date') ?? '';
    await boton.trigger('click');
    await flushPromises();

    expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    const updateEvents = wrapper.emitted('update:modelValue');
    expect(updateEvents?.[0]?.[0]).toBe(fechaNueva);
  });

  it('renders empty state when bloques array is empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          fecha: '2026-09-07',
          servicioId: servicioIdMock,
          peluqueroId: null,
          bloques: [],
        }),
      }),
    );

    const wrapper = mount(CalendarioDisponibilidad, {
      props: {
        servicioId: servicioIdMock,
        modelValue: '2026-09-07',
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('No hay horarios disponibles para esta fecha.');
  });

  it('renders error state when API fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({
          message: 'Error al consultar disponibilidad del local',
        }),
      }),
    );

    const wrapper = mount(CalendarioDisponibilidad, {
      props: {
        servicioId: servicioIdMock,
        modelValue: '2026-09-07',
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="error-state"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('Error al consultar disponibilidad del local');
  });
});
