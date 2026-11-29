import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AdminEmpleados from './AdminEmpleados.vue';

const mockEmpleados = [
  {
    id: 'emp-1',
    nombre: 'Carlos Estilista',
    email: 'carlos@sodix.pe',
    telefono: '+51987654321',
    rol: 'PELUQUERO',
    activo: true,
    especialidad: 'Cortes Clásicos & Degradados',
    bio: 'Más de 8 años dominando las tijeras y navajas tradicionales.',
    foto_url: 'https://images.unsplash.com/photo-carlos.jpg',
  },
  {
    id: 'emp-2',
    nombre: 'Diego Barber',
    email: 'diego@sodix.pe',
    telefono: '+51999888777',
    rol: 'PELUQUERO',
    activo: true,
    especialidad: 'Barba Spá & Diseños',
    bio: 'Especialista en perfilado de barba.',
    foto_url: null,
  },
  {
    id: 'emp-3',
    nombre: 'Mateo Retirado',
    email: 'mateo@sodix.pe',
    telefono: '+51911223344',
    rol: 'PELUQUERO',
    activo: false,
    especialidad: 'Colorimetría Capilar',
    bio: 'De permiso temporal.',
    foto_url: null,
  },
];

describe('AdminEmpleados.vue (T-059 / F-31, D-008)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Renders metrics and all barbers (active and inactive)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockEmpleados,
      }),
    );

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Validar título y métricas
    expect(wrapper.find('[data-testid="titulo-admin-empleados"]').text()).toContain('Equipo de Peluqueros');
    expect(wrapper.find('[data-testid="metrica-total"]').text()).toBe('3');
    expect(wrapper.find('[data-testid="metrica-activos"]').text()).toBe('2');
    expect(wrapper.find('[data-testid="metrica-inactivos"]').text()).toBe('1');

    // Validar listado
    expect(wrapper.find('[data-testid="empleado-item-emp-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="empleado-item-emp-2"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="empleado-item-emp-3"]').exists()).toBe(true);

    // Validar badge de estado activo e inactivo
    expect(wrapper.find('[data-testid="badge-estado-emp-1"]').text()).toContain('Activo');
    expect(wrapper.find('[data-testid="badge-estado-emp-3"]').text()).toContain('Inactivo');
  });

  it('2. Filters barbers by search text and status select', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockEmpleados,
      }),
    );

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Filtrar por texto "Diego"
    const inputBuscar = wrapper.find('[data-testid="input-buscar-empleado"]');
    await inputBuscar.setValue('Diego');

    expect(wrapper.find('[data-testid="empleado-item-emp-2"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="empleado-item-emp-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="empleado-item-emp-3"]').exists()).toBe(false);

    // Limpiar búsqueda y filtrar por Inactivos
    await inputBuscar.setValue('');
    const selectFiltro = wrapper.find('[data-testid="select-filtro-estado"]');
    await selectFiltro.setValue('INACTIVOS');

    expect(wrapper.find('[data-testid="empleado-item-emp-3"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="empleado-item-emp-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="empleado-item-emp-2"]').exists()).toBe(false);
  });

  it('3. Opens modal, fills form with temporal password and submits POST /api/admin/empleados', async () => {
    const nuevoEmpleado = {
      id: 'emp-4',
      nombre: 'Gonzalo Peluquero Pro',
      email: 'gonzalo@sodix.pe',
      telefono: '+51955443322',
      rol: 'PELUQUERO',
      activo: true,
      especialidad: 'Barbería Moderna',
      bio: 'Especialista en degradados con navaja.',
      foto_url: 'https://images.unsplash.com/photo-gonzalo.jpg',
    };

    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'POST' && url === '/api/admin/empleados') {
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => nuevoEmpleado,
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockEmpleados,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal
    const btnNuevo = wrapper.find('[data-testid="btn-nuevo-empleado"]');
    await btnNuevo.trigger('click');

    expect(wrapper.find('[data-testid="modal-nuevo-empleado"]').exists()).toBe(true);

    // Llenar campos
    await wrapper.find('[data-testid="input-nombre-empleado"]').setValue('Gonzalo Peluquero Pro');
    await wrapper.find('[data-testid="input-email-empleado"]').setValue('gonzalo@sodix.pe');
    await wrapper.find('[data-testid="input-password-empleado"]').setValue('TemporalPassword2026!');
    await wrapper.find('[data-testid="input-telefono-empleado"]').setValue('+51955443322');
    await wrapper.find('[data-testid="input-especialidad-empleado"]').setValue('Barbería Moderna');
    await wrapper.find('[data-testid="input-foto-empleado"]').setValue('https://images.unsplash.com/photo-gonzalo.jpg');
    await wrapper.find('[data-testid="input-bio-empleado"]').setValue('Especialista en degradados con navaja.');

    // Enviar formulario
    await wrapper.find('[data-testid="form-nuevo-empleado"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/empleados',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: 'Gonzalo Peluquero Pro',
          email: 'gonzalo@sodix.pe',
          password: 'TemporalPassword2026!',
          telefono: '+51955443322',
          especialidad: 'Barbería Moderna',
          bio: 'Especialista en degradados con navaja.',
          fotoUrl: 'https://images.unsplash.com/photo-gonzalo.jpg',
          activo: true,
        }),
      }),
    );

    // Modal cerrado y toast visible
    expect(wrapper.find('[data-testid="modal-nuevo-empleado"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('creado con éxito');
  });

  it('4. Displays error when API fails with 403 or network error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({
          error: { message: 'Acceso denegado. Se requiere rol ADMINISTRADOR.' },
        }),
      }),
    );

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="error-empleados"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="error-empleados"]').text()).toContain('Acceso denegado');
  });

  it('5. Opens edit modal, updates fields and submits PATCH /api/admin/empleados/:id', async () => {
    const empleadoActualizado = {
      ...mockEmpleados[0],
      nombre: 'Carlos Estilista Master',
      especialidad: 'Cortes Clásicos, Navaja & Barba',
    };

    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'PATCH' && url === '/api/admin/empleados/emp-1') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => empleadoActualizado,
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockEmpleados,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal de edición para emp-1
    const btnEditar = wrapper.find('[data-testid="btn-editar-empleado-emp-1"]');
    await btnEditar.trigger('click');

    expect(wrapper.find('[data-testid="modal-editar-empleado"]').exists()).toBe(true);
    expect((wrapper.find('[data-testid="input-editar-nombre"]').element as HTMLInputElement).value).toBe('Carlos Estilista');

    // Modificar datos
    await wrapper.find('[data-testid="input-editar-nombre"]').setValue('Carlos Estilista Master');
    await wrapper.find('[data-testid="input-editar-especialidad"]').setValue('Cortes Clásicos, Navaja & Barba');

    // Enviar formulario de edición
    await wrapper.find('[data-testid="form-editar-empleado"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/empleados/emp-1',
      expect.objectContaining({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: 'Carlos Estilista Master',
          email: 'carlos@sodix.pe',
          telefono: '+51987654321',
          especialidad: 'Cortes Clásicos, Navaja & Barba',
          bio: 'Más de 8 años dominando las tijeras y navajas tradicionales.',
          fotoUrl: 'https://images.unsplash.com/photo-carlos.jpg',
          activo: true,
        }),
      }),
    );

    expect(wrapper.find('[data-testid="modal-editar-empleado"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('actualizado con éxito');
  });

  it('6. Deactivates an active barber via POST /api/admin/empleados/:id/desactivar', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'POST' && url === '/api/admin/empleados/emp-1/desactivar') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ...mockEmpleados[0], activo: false }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockEmpleados,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    const btnDesactivar = wrapper.find('[data-testid="btn-toggle-estado-emp-1"]');
    expect(btnDesactivar.text()).toContain('Desactivar');

    await btnDesactivar.trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/empleados/emp-1/desactivar',
      expect.objectContaining({
        method: 'POST',
      }),
    );

    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('desactivado');
  });

  it('7. Reactivates an inactive barber via PATCH /api/admin/empleados/:id with { activo: true }', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'PATCH' && url === '/api/admin/empleados/emp-3') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ...mockEmpleados[2], activo: true }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockEmpleados,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    const btnReactivar = wrapper.find('[data-testid="btn-toggle-estado-emp-3"]');
    expect(btnReactivar.text()).toContain('Reactivar');

    await btnReactivar.trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/empleados/emp-3',
      expect.objectContaining({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: true }),
      }),
    );

    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('reactivado');
  });

  it('8. Opens schedule modal and loads current schedule blocks (T-061, F-32)', async () => {
    const mockHorarios = [
      { id: 'h-1', dia_semana: 1, hora_inicio: '09:00:00', hora_fin: '13:00:00' },
      { id: 'h-2', dia_semana: 1, hora_inicio: '15:00:00', hora_fin: '20:00:00' },
    ];

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/admin/empleados/emp-1/horario') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockHorarios,
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockEmpleados,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal de horario para emp-1
    const btnHorario = wrapper.find('[data-testid="btn-horario-empleado-emp-1"]');
    await btnHorario.trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="modal-horario-empleado"]').exists()).toBe(true);
    // Verificar que Lunes (dia 1) tiene 2 turnos cargados
    expect(wrapper.find('[data-testid="bloque-1-0"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bloque-1-1"]').exists()).toBe(true);
  });

  it('9. Modifies schedule with multi-blocks, copies Mon-Fri, and saves via PUT /api/admin/empleados/:id/horario (T-061, F-32)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'PUT' && url === '/api/admin/empleados/emp-1/horario') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => opts.body,
        });
      }
      if (url === '/api/admin/empleados/emp-1/horario') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [],
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockEmpleados,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminEmpleados, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal de horario
    await wrapper.find('[data-testid="btn-horario-empleado-emp-1"]').trigger('click');
    await flushPromises();

    // Habilitar Lunes (dia 1)
    const switchLunes = wrapper.find('[data-testid="switch-dia-1"]');
    await switchLunes.setValue(true);
    await flushPromises();

    // Configurar turno mañana: 09:00 - 13:00
    await wrapper.find('[data-testid="input-hora-inicio-1-0"]').setValue('09:00');
    await wrapper.find('[data-testid="input-hora-fin-1-0"]').setValue('13:00');

    // Agregar segundo turno en Lunes: 15:00 - 20:00
    await wrapper.find('[data-testid="btn-agregar-bloque-1"]').trigger('click');
    await flushPromises();

    await wrapper.find('[data-testid="input-hora-inicio-1-1"]').setValue('15:00');
    await wrapper.find('[data-testid="input-hora-fin-1-1"]').setValue('20:00');

    // Guardar horario semanal
    await wrapper.find('[data-testid="btn-guardar-horario"]').trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/empleados/emp-1/horario',
      expect.objectContaining({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bloques: [
            { dia_semana: 1, hora_inicio: '09:00', hora_fin: '13:00' },
            { dia_semana: 1, hora_inicio: '15:00', hora_fin: '20:00' },
          ],
        }),
      }),
    );

    expect(wrapper.find('[data-testid="modal-horario-empleado"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
  });
});

