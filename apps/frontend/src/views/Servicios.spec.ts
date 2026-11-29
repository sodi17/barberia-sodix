import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import Servicios from './Servicios.vue';

describe('Servicios.vue Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders page header title and subtitle', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([]),
    });

    const wrapper = mount(Servicios, {
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn })],
        stubs: {
          RouterLink: {
            template: '<a><slot /></a>',
          },
        },
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('CATÁLOGO DE SERVICIOS');
    expect(wrapper.text()).toContain('Explora nuestra selección completa de servicios');
  });

  it('fetches and displays ALL active services without truncating', async () => {
    const mockServicios = [
      {
        id: 'srv-1',
        nombre: 'Corte Clásico',
        descripcion: 'Corte tradicional',
        duracion_minutos: 30,
        precio: '35.00',
        activo: true,
      },
      {
        id: 'srv-2',
        nombre: 'Corte y Barba',
        descripcion: 'Combo completo',
        duracion_minutos: 50,
        precio: '55.00',
        activo: true,
      },
      {
        id: 'srv-3',
        nombre: 'Perfilado de Barba',
        descripcion: 'Diseño de barba',
        duracion_minutos: 25,
        precio: '25.00',
        activo: true,
      },
      {
        id: 'srv-4',
        nombre: 'Tinte de Cabello',
        descripcion: 'Coloración profesional',
        duracion_minutos: 60,
        precio: '70.00',
        activo: true,
      },
      {
        id: 'srv-5',
        nombre: 'Exfoliación Facial',
        descripcion: 'Tratamiento de piel',
        duracion_minutos: 20,
        precio: '30.00',
        activo: true,
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockServicios),
    });

    const wrapper = mount(Servicios, {
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn })],
        stubs: {
          RouterLink: {
            template: '<a><slot /></a>',
          },
        },
      },
    });

    await flushPromises();

    expect(global.fetch).toHaveBeenCalledWith('/api/servicios');
    // Verify ALL 5 services are rendered
    expect(wrapper.text()).toContain('Corte Clásico');
    expect(wrapper.text()).toContain('Corte y Barba');
    expect(wrapper.text()).toContain('Perfilado de Barba');
    expect(wrapper.text()).toContain('Tinte de Cabello');
    expect(wrapper.text()).toContain('Exfoliación Facial');
  });

  it('renders error state when fetch fails', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ message: 'Server error' }),
    });

    const wrapper = mount(Servicios, {
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn })],
        stubs: {
          RouterLink: {
            template: '<a><slot /></a>',
          },
        },
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('No se pudo cargar el catálogo de servicios');
  });
});
