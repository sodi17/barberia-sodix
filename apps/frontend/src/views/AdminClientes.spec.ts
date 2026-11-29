import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AdminClientes from './AdminClientes.vue';

const mockRespuestaClientes = {
  clientes: [
    {
      id: 'cli-1111-2222-3333-4444',
      nombre: 'Carlos Mendoza',
      email: 'carlos@cliente.pe',
      telefono: '987654321',
      rol: 'CLIENTE',
      activo: true,
      createdAt: '2026-08-01T10:00:00.000Z',
      totalReservas: 4,
    },
    {
      id: 'cli-2222-3333-4444-5555',
      nombre: 'Ana Inactiva',
      email: 'ana@inactiva.pe',
      telefono: null,
      rol: 'CLIENTE',
      activo: false,
      createdAt: '2026-08-10T12:00:00.000Z',
      totalReservas: 1,
    },
  ],
  total: 2,
  pagina: 1,
  totalPaginas: 1,
  limite: 20,
  resumen: {
    total: 2,
    activos: 1,
    inactivos: 1,
  },
};

describe('AdminClientes.vue (T-069 / F-38)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Renderiza métricas de resumen y listado de clientes (activos e inactivos)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockRespuestaClientes,
      }),
    );

    const wrapper = mount(AdminClientes, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Métricas
    expect(wrapper.find('[data-test="metrica-total-clientes"]').text()).toBe('2');
    expect(wrapper.find('[data-test="metrica-clientes-activos"]').text()).toBe('1');
    expect(wrapper.find('[data-test="metrica-clientes-inactivos"]').text()).toBe('1');

    // Tabla
    expect(wrapper.find('[data-test="fila-cliente-cli-1111-2222-3333-4444"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="nombre-cliente-cli-1111-2222-3333-4444"]').text()).toBe('Carlos Mendoza');
    expect(wrapper.find('[data-test="badge-activo-cli-1111-2222-3333-4444"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="badge-inactivo-cli-2222-3333-4444-5555"]').exists()).toBe(true);
  });

  it('2. Abre modal de confirmación y desactiva cliente', async () => {
    const fetchStub = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/desactivar')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            ...mockRespuestaClientes.clientes[0],
            activo: false,
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => mockRespuestaClientes,
      });
    });
    vi.stubGlobal('fetch', fetchStub);

    const wrapper = mount(AdminClientes, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Click en botón desactivar del cliente 1
    const btnDesactivar = wrapper.find('[data-test="btn-desactivar-cli-1111-2222-3333-4444"]');
    expect(btnDesactivar.exists()).toBe(true);
    await btnDesactivar.trigger('click');

    // Modal de confirmación abierto
    expect(wrapper.find('[data-testid="modal-confirmacion-cliente"]').exists()).toBe(true);

    // Confirmar
    const btnConfirmar = wrapper.find('[data-test="btn-confirmar-accion"]');
    await btnConfirmar.trigger('click');
    await flushPromises();

    expect(fetchStub).toHaveBeenCalledWith(
      '/api/admin/clientes/cli-1111-2222-3333-4444/desactivar',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
