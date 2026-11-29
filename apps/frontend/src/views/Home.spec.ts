import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import Home from './Home.vue';

describe('Home.vue Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders hero title and CTA button properly', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/servicios')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ message: 'Not found' }),
      });
    });

    const wrapper = mount(Home, {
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

    expect(wrapper.text()).toContain('CORTE DE CLASE');
    expect(wrapper.text()).toContain('RESERVAR CITA');
  });

  it('loads services from GET /api/servicios and displays them', async () => {
    const mockServicios = [
      {
        id: 'srv-1',
        nombre: 'Corte Clásico',
        descripcion: 'Corte de cabello masculino',
        duracion_minutos: 30,
        precio: '35.50',
        activo: true,
      },
    ];

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/servicios')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockServicios),
        });
      }
      return Promise.resolve({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ message: 'Not found' }),
      });
    });

    const wrapper = mount(Home, {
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

    expect(wrapper.text()).toContain('Corte Clásico');
    expect(wrapper.text()).toContain('S/. 35.50');
  });

  it('handles 404 from GET /api/peluqueros gracefully without crashing', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/servicios')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        });
      }
      if (url.includes('/api/peluqueros')) {
        return Promise.resolve({
          ok: false,
          status: 404,
          json: () => Promise.resolve({ message: 'Not Found' }),
        });
      }
      return Promise.reject(new Error('Unknown endpoint'));
    });

    const wrapper = mount(Home, {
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

    expect(wrapper.text()).toContain('NUESTRO EQUIPO');
    expect(wrapper.text()).toContain('Nuestro equipo se encuentra preparando sus perfiles');
  });
});
