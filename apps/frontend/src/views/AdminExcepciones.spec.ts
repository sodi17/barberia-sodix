import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AdminExcepciones from './AdminExcepciones.vue';

const mockExcepciones = [
  {
    id: 'exc-1',
    peluquero_id: null,
    fecha: '2026-12-25',
    tipo: 'CIERRE',
    hora_inicio: null,
    hora_fin: null,
    motivo: 'Navidad - Feriado Nacional',
    created_at: '2026-09-01T10:00:00Z',
    peluquero_nombre: null,
    peluquero_email: null,
  },
  // Rango consecutivo de 3 días para Carlos Estilista (CIERRE)
  {
    id: 'exc-2a',
    peluquero_id: 'emp-1',
    fecha: '2026-10-15',
    tipo: 'CIERRE',
    hora_inicio: null,
    hora_fin: null,
    motivo: 'Permiso médico',
    created_at: '2026-09-02T10:00:00Z',
    peluquero_nombre: 'Carlos Estilista',
    peluquero_email: 'carlos@sodix.pe',
  },
  {
    id: 'exc-2b',
    peluquero_id: 'emp-1',
    fecha: '2026-10-16',
    tipo: 'CIERRE',
    hora_inicio: null,
    hora_fin: null,
    motivo: 'Permiso médico',
    created_at: '2026-09-02T10:00:00Z',
    peluquero_nombre: 'Carlos Estilista',
    peluquero_email: 'carlos@sodix.pe',
  },
  {
    id: 'exc-2c',
    peluquero_id: 'emp-1',
    fecha: '2026-10-17',
    tipo: 'CIERRE',
    hora_inicio: null,
    hora_fin: null,
    motivo: 'Permiso médico',
    created_at: '2026-09-02T10:00:00Z',
    peluquero_nombre: 'Carlos Estilista',
    peluquero_email: 'carlos@sodix.pe',
  },
  // Caso Mixto: Medio turno previo para Carlos Estilista el 2026-10-14 (HORARIO_ESPECIAL)
  {
    id: 'exc-2-prev',
    peluquero_id: 'emp-1',
    fecha: '2026-10-14',
    tipo: 'HORARIO_ESPECIAL',
    hora_inicio: '09:00',
    hora_fin: '13:00',
    motivo: 'Medio turno previo a permiso',
    created_at: '2026-09-02T09:00:00Z',
    peluquero_nombre: 'Carlos Estilista',
    peluquero_email: 'carlos@sodix.pe',
  },
  // Jornada especial para Diego Barber (HORARIO_ESPECIAL)
  {
    id: 'exc-3',
    peluquero_id: 'emp-2',
    fecha: '2026-10-20',
    tipo: 'HORARIO_ESPECIAL',
    hora_inicio: '14:00',
    hora_fin: '18:00',
    motivo: 'Turno tarde especial',
    created_at: '2026-09-03T10:00:00Z',
    peluquero_nombre: 'Diego Barber',
    peluquero_email: 'diego@sodix.pe',
  },
];

const mockEmpleados = [
  {
    id: 'emp-1',
    nombre: 'Carlos Estilista',
    email: 'carlos@sodix.pe',
    activo: true,
  },
  {
    id: 'emp-2',
    nombre: 'Diego Barber',
    email: 'diego@sodix.pe',
    activo: true,
  },
];

describe('AdminExcepciones.vue (T-062 / F-33 + Métricas Semánticas)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function setupFetchMock(customExcepciones = mockExcepciones) {
    return vi.fn().mockImplementation(async (url: string, options?: RequestInit) => {
      if (url.includes('/api/admin/excepciones') && (!options || options.method === 'GET' || !options.method)) {
        return {
          ok: true,
          json: async () => customExcepciones,
        };
      }
      if (url.includes('/api/admin/empleados')) {
        return {
          ok: true,
          json: async () => mockEmpleados,
        };
      }
      if (url.includes('/api/admin/excepciones') && options?.method === 'POST') {
        const body = JSON.parse(options.body as string);
        return {
          ok: true,
          json: async () => ({
            mensaje: 'Excepción creada',
            registros: [
              {
                id: 'exc-new',
                peluquero_id: body.peluqueroId,
                fecha: body.fecha,
                tipo: body.tipo,
                motivo: body.motivo,
              },
            ],
          }),
        };
      }
      if (url.includes('/api/admin/excepciones/') && options?.method === 'DELETE') {
        return {
          ok: true,
          json: async () => ({
            mensaje: 'Excepción eliminada correctamente',
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
  }

  it('1. Renders refined semantic metrics: Feriados del Local, Ausencias de Peluqueros y Jornadas Especiales', async () => {
    vi.stubGlobal('fetch', setupFetchMock());

    const wrapper = mount(AdminExcepciones, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Verify title
    expect(wrapper.find('[data-testid="titulo-admin-excepciones"]').text()).toContain('Feriados y Cierres Excepcionales');

    // Verify semantic metrics:
    // 1. Feriados del Local = 1 feriado global
    expect(wrapper.find('[data-testid="metrica-globales"]').text()).toBe('1');
    expect(wrapper.text()).toContain('1 días de cierre general');

    // 2. Ausencias / Vacaciones = 3 días de cierre total (Carlos)
    expect(wrapper.find('[data-testid="metrica-cierres"]').text()).toBe('3');
    expect(wrapper.text()).toContain('En 1 peluquero (sin atención)');

    // 3. Jornadas Especiales = 2 días (1 Carlos + 1 Diego)
    expect(wrapper.find('[data-testid="metrica-especiales"]').text()).toBe('2');
    expect(wrapper.text()).toContain('En 2 peluqueros (con atención)');

    // Verification of grouped range:
    expect(wrapper.text()).toContain('3 días consecutivos');
    expect(wrapper.text()).toContain('2026-10-15 — 2026-10-17');
    expect(wrapper.text()).toContain('Medio turno previo a permiso');
  });

  it('2. Filters by scope, type, and search query', async () => {
    vi.stubGlobal('fetch', setupFetchMock());

    const wrapper = mount(AdminExcepciones, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Filter by Tipo: CIERRE
    const tipoSelect = wrapper.find('[data-testid="select-filtro-tipo"]');
    await tipoSelect.setValue('CIERRE');

    expect(wrapper.text()).toContain('Navidad - Feriado Nacional');
    expect(wrapper.text()).toContain('Permiso médico');
    expect(wrapper.text()).not.toContain('Turno tarde especial');
    expect(wrapper.text()).not.toContain('Medio turno previo');

    // Filter by Tipo: HORARIO_ESPECIAL
    await tipoSelect.setValue('HORARIO_ESPECIAL');
    expect(wrapper.text()).not.toContain('Navidad - Feriado Nacional');
    expect(wrapper.text()).not.toContain('Permiso médico');
    expect(wrapper.text()).toContain('Turno tarde especial');
    expect(wrapper.text()).toContain('Medio turno previo');

    // Reset Tipo and Filter by Scope: GLOBALES
    await tipoSelect.setValue('TODOS');
    const scopeSelect = wrapper.find('[data-testid="select-filtro-alcance"]');
    await scopeSelect.setValue('GLOBALES');

    expect(wrapper.text()).toContain('Navidad - Feriado Nacional');
    expect(wrapper.text()).not.toContain('Carlos Estilista');
  });

  it('3. Opens modal and creates a GLOBAL exception (peluqueroId: null)', async () => {
    const fetchMock = setupFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminExcepciones, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Open modal
    const openBtn = wrapper.find('[data-testid="btn-nueva-excepcion"]');
    await openBtn.trigger('click');

    expect(wrapper.find('[data-testid="modal-nueva-excepcion"]').exists()).toBe(true);

    // Fill form
    await wrapper.find('[data-testid="input-fecha-excepcion"]').setValue('2026-11-01');
    await wrapper.find('[data-testid="input-motivo-excepcion"]').setValue('Día de todos los Santos');

    // Submit form
    await wrapper.find('[data-testid="form-nueva-excepcion"]').trigger('submit.prevent');
    await flushPromises();

    const postCall = fetchMock.mock.calls.find(
      ([url, opt]) => url.includes('/api/admin/excepciones') && opt?.method === 'POST',
    );

    expect(postCall).toBeDefined();
    const payload = JSON.parse(postCall![1].body);
    expect(payload.peluqueroId).toBeNull();
    expect(payload.fecha).toBe('2026-11-01');
    expect(payload.tipo).toBe('CIERRE');
    expect(payload.motivo).toBe('Día de todos los Santos');
  });

  it('4. Creates a barber-specific HORARIO_ESPECIAL exception', async () => {
    const fetchMock = setupFetchMock();
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminExcepciones, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Open modal
    await wrapper.find('[data-testid="btn-nueva-excepcion"]').trigger('click');

    // Select Barber scope
    await wrapper.find('[data-testid="radio-alcance-peluquero"]').setValue('PELUQUERO');
    await flushPromises();

    await wrapper.find('[data-testid="select-peluquero-excepcion"]').setValue('emp-1');

    // Select Horario Especial
    await wrapper.find('[data-testid="radio-tipo-especial"]').setValue('HORARIO_ESPECIAL');
    await flushPromises();

    await wrapper.find('[data-testid="input-hora-inicio-excepcion"]').setValue('14:00');
    await wrapper.find('[data-testid="input-hora-fin-excepcion"]').setValue('19:00');

    await wrapper.find('[data-testid="input-fecha-excepcion"]').setValue('2026-10-18');
    await wrapper.find('[data-testid="input-motivo-excepcion"]').setValue('Cobertura especial tarde');

    // Submit
    await wrapper.find('[data-testid="form-nueva-excepcion"]').trigger('submit.prevent');
    await flushPromises();

    const postCall = fetchMock.mock.calls.find(
      ([url, opt]) => url.includes('/api/admin/excepciones') && opt?.method === 'POST',
    );

    expect(postCall).toBeDefined();
    const payload = JSON.parse(postCall![1].body);
    expect(payload.peluqueroId).toBe('emp-1');
    expect(payload.tipo).toBe('HORARIO_ESPECIAL');
    expect(payload.horaInicio).toBe('14:00');
    expect(payload.horaFin).toBe('19:00');
    expect(payload.fecha).toBe('2026-10-18');
  });

  it('5. Deletes a full multi-day group in batch when clicking delete button and confirming', async () => {
    const fetchMock = setupFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const wrapper = mount(AdminExcepciones, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Find the delete button for the 3-day group (id is exc-2a)
    const deleteRangeBtn = wrapper.find('[data-testid="btn-eliminar-excepcion-exc-2a"]');
    expect(deleteRangeBtn.exists()).toBe(true);
    expect(deleteRangeBtn.text()).toContain('Eliminar Rango (3d)');

    await deleteRangeBtn.trigger('click');
    await flushPromises();

    // Verify all 3 IDs were sent to delete
    const deleteCalls = fetchMock.mock.calls.filter(
      ([url, opt]) => url.includes('/api/admin/excepciones/') && opt?.method === 'DELETE',
    );

    expect(deleteCalls.length).toBe(3);
    const deletedUrls = deleteCalls.map(([url]) => url);
    expect(deletedUrls).toContain('/api/admin/excepciones/exc-2a');
    expect(deletedUrls).toContain('/api/admin/excepciones/exc-2b');
    expect(deletedUrls).toContain('/api/admin/excepciones/exc-2c');
  });
});
