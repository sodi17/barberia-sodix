import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import Peluqueros from './Peluqueros.vue';

describe('Peluqueros.vue Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders page header title and subtitle', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([]),
    });

    const wrapper = mount(Peluqueros, {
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
    expect(wrapper.text()).toContain('Conoce a nuestro equipo de peluqueros y estilistas profesionales');
  });

  it('fetches and displays all active barbers with photo, name, and specialty fallback', async () => {
    const mockPeluqueros = [
      {
        id: 'usr-1',
        nombre: 'Carlos Barber',
        especialidad: 'Cortes clásicos',
        bio: 'Experto',
        foto_url: 'https://example.com/carlos.jpg',
      },
      {
        id: 'usr-2',
        nombre: 'Diego Barber',
        especialidad: null,
        bio: null,
        foto_url: null,
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockPeluqueros),
    });

    const wrapper = mount(Peluqueros, {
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

    expect(global.fetch).toHaveBeenCalledWith('/api/peluqueros');
    expect(wrapper.text()).toContain('Carlos Barber');
    expect(wrapper.text()).toContain('Cortes clásicos');
    expect(wrapper.text()).toContain('Diego Barber');
    expect(wrapper.text()).toContain('Estilista profesional');
  });

  it('renders error state when fetch fails', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ message: 'Server error' }),
    });

    const wrapper = mount(Peluqueros, {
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

    expect(wrapper.text()).toContain('No se pudo cargar el listado del equipo');
  });
});
