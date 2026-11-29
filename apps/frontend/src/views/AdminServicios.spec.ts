import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AdminServicios from './AdminServicios.vue';

const mockServicios = [
  {
    id: 'srv-1',
    nombre: 'Corte Clásico',
    descripcion: 'Corte tradicional de cabello con tijera y máquina.',
    duracion_minutos: 30,
    precio: '35.00',
    activo: true,
  },
  {
    id: 'srv-2',
    nombre: 'Afeitado Tradicional',
    descripcion: 'Afeitado al ras con toallas calientes y navaja.',
    duracion_minutos: 25,
    precio: '25.00',
    activo: true,
  },
  {
    id: 'srv-3',
    nombre: 'Tratamiento Capilar Anticaída',
    descripcion: 'Masaje y lociones fortificantes.',
    duracion_minutos: 45,
    precio: '60.00',
    activo: false,
  },
];

describe('AdminServicios.vue (T-057 / F-30)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Renders catalog metrics and all services (active and inactive)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockServicios,
      }),
    );

    const wrapper = mount(AdminServicios, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Validar título y métricas
    expect(wrapper.find('[data-testid="titulo-admin-servicios"]').text()).toContain('Catálogo de Servicios');
    expect(wrapper.find('[data-testid="metrica-total"]').text()).toBe('3');
    expect(wrapper.find('[data-testid="metrica-activos"]').text()).toBe('2');
    expect(wrapper.find('[data-testid="metrica-inactivos"]').text()).toBe('1');
    expect(wrapper.find('[data-testid="metrica-precio-promedio"]').text()).toBe('S/ 40.00');

    // Validar listado
    expect(wrapper.find('[data-testid="servicio-item-srv-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="servicio-item-srv-2"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="servicio-item-srv-3"]').exists()).toBe(true);

    // Validar badge de estado activo e inactivo
    expect(wrapper.find('[data-testid="badge-estado-srv-1"]').text()).toContain('Activo');
    expect(wrapper.find('[data-testid="badge-estado-srv-3"]').text()).toContain('Inactivo');
  });

  it('2. Filters services by text query and by status select', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockServicios,
      }),
    );

    const wrapper = mount(AdminServicios, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Filtrar por texto "Afeitado"
    const inputBuscar = wrapper.find('[data-testid="input-buscar-servicio"]');
    await inputBuscar.setValue('Afeitado');

    expect(wrapper.find('[data-testid="servicio-item-srv-2"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="servicio-item-srv-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="servicio-item-srv-3"]').exists()).toBe(false);

    // Limpiar búsqueda y filtrar por Inactivos
    await inputBuscar.setValue('');
    const selectFiltro = wrapper.find('[data-testid="select-filtro-estado"]');
    await selectFiltro.setValue('INACTIVOS');

    expect(wrapper.find('[data-testid="servicio-item-srv-3"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="servicio-item-srv-1"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="servicio-item-srv-2"]').exists()).toBe(false);
  });

  it('3. Opens modal, fills form and submits new service (POST /api/admin/servicios)', async () => {
    const nuevoServicio = {
      id: 'srv-4',
      nombre: 'Barba Deluxe Spá',
      descripcion: 'Toalla caliente y aceites esenciales',
      duracion_minutos: 30,
      precio: '45.00',
      activo: true,
    };

    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'POST' && url === '/api/admin/servicios') {
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => nuevoServicio,
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockServicios,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminServicios, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Abrir modal
    const btnNuevo = wrapper.find('[data-testid="btn-nuevo-servicio"]');
    await btnNuevo.trigger('click');

    expect(wrapper.find('[data-testid="modal-nuevo-servicio"]').exists()).toBe(true);

    // Llenar campos
    await wrapper.find('[data-testid="input-nombre-servicio"]').setValue('Barba Deluxe Spá');
    await wrapper.find('[data-testid="input-duracion-servicio"]').setValue(30);
    await wrapper.find('[data-testid="input-precio-servicio"]').setValue(45);
    await wrapper.find('[data-testid="input-descripcion-servicio"]').setValue('Toalla caliente y aceites esenciales');

    // Enviar formulario
    await wrapper.find('[data-testid="form-nuevo-servicio"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/servicios',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: 'Barba Deluxe Spá',
          descripcion: 'Toalla caliente y aceites esenciales',
          duracionMinutos: 30,
          precio: 45,
          activo: true,
        }),
      }),
    );

    // Modal cerrado y toast visible
    expect(wrapper.find('[data-testid="modal-nuevo-servicio"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('creado con éxito');
  });

  it('4. Displays error message when API fails with 403 or network error', async () => {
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

    const wrapper = mount(AdminServicios, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="error-servicios"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="error-servicios"]').text()).toContain('Acceso denegado');
  });

  it('5. Opens edit modal, updates fields and submits PATCH /api/admin/servicios/:id (T-058)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'PATCH' && url === '/api/admin/servicios/srv-1') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            id: 'srv-1',
            nombre: 'Corte Clásico VIP',
            descripcion: 'Corte tradicional y peinado.',
            duracion_minutos: 40,
            precio: '50.00',
            activo: true,
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockServicios,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminServicios, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Clic en editar srv-1
    const btnEditar = wrapper.find('[data-testid="btn-editar-servicio-srv-1"]');
    expect(btnEditar.exists()).toBe(true);
    await btnEditar.trigger('click');

    expect(wrapper.find('[data-testid="modal-editar-servicio"]').exists()).toBe(true);

    // Formulario precargado con datos de srv-1
    const inputNombre = wrapper.find('[data-testid="input-editar-nombre"]');
    expect((inputNombre.element as HTMLInputElement).value).toBe('Corte Clásico');

    // Modificar datos
    await inputNombre.setValue('Corte Clásico VIP');
    await wrapper.find('[data-testid="input-editar-duracion"]').setValue(40);
    await wrapper.find('[data-testid="input-editar-precio"]').setValue(50);
    await wrapper.find('[data-testid="input-editar-descripcion"]').setValue('Corte tradicional y peinado.');

    // Enviar PATCH
    await wrapper.find('[data-testid="form-editar-servicio"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/servicios/srv-1',
      expect.objectContaining({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: 'Corte Clásico VIP',
          descripcion: 'Corte tradicional y peinado.',
          duracionMinutos: 40,
          precio: 50,
          activo: true,
        }),
      }),
    );

    // Modal cerrado y toast mostrado
    expect(wrapper.find('[data-testid="modal-editar-servicio"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('actualizado con éxito');
  });

  it('6. Deactivates an active service via POST /api/admin/servicios/:id/desactivar (T-058)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'POST' && url === '/api/admin/servicios/srv-1/desactivar') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            id: 'srv-1',
            nombre: 'Corte Clásico',
            activo: false,
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockServicios,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminServicios, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // srv-1 está activo -> botón dice Desactivar
    const btnToggle = wrapper.find('[data-testid="btn-toggle-estado-srv-1"]');
    expect(btnToggle.text()).toContain('Desactivar');

    await btnToggle.trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/servicios/srv-1/desactivar',
      expect.objectContaining({
        method: 'POST',
      }),
    );

    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('desactivado correctamente');
  });

  it('7. Reactivates an inactive service via PATCH /api/admin/servicios/:id (T-058)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'PATCH' && url === '/api/admin/servicios/srv-3') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            id: 'srv-3',
            nombre: 'Tratamiento Capilar Anticaída',
            activo: true,
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockServicios,
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminServicios, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // srv-3 está inactivo -> botón dice Reactivar
    const btnToggle = wrapper.find('[data-testid="btn-toggle-estado-srv-3"]');
    expect(btnToggle.text()).toContain('Reactivar');

    await btnToggle.trigger('click');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/servicios/srv-3',
      expect.objectContaining({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: true }),
      }),
    );

    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('reactivado correctamente');
  });
});
