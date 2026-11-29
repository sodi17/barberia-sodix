import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import AppHeader from './AppHeader.vue';
import { useAuthStore } from '../stores/auth';

describe('AppHeader.vue Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders "Iniciar Sesión" when user is NOT authenticated', async () => {
    const wrapper = mount(AppHeader, {
      global: {
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              auth: {
                user: null,
                initialized: true,
              },
            },
          }),
        ],
        stubs: {
          RouterLink: {
            template: '<a><slot /></a>',
          },
        },
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Iniciar Sesión');
    expect(wrapper.text()).toContain('Registrarse');
    expect(wrapper.text()).toContain('Reservar');
    expect(wrapper.text()).not.toContain('Mi perfil');
  });

  it('renders user dropdown with first name when user IS authenticated', async () => {
    const wrapper = mount(AppHeader, {
      global: {
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              auth: {
                user: {
                  id: 'usr-1',
                  nombre: 'José Soto',
                  email: 'jose@test.com',
                  telefono: '987654321',
                  rol: 'CLIENTE',
                },
                initialized: true,
              },
            },
          }),
        ],
        stubs: {
          RouterLink: {
            template: '<a><slot /></a>',
          },
        },
      },
    });

    await flushPromises();

    // Verify "Iniciar Sesión" is gone, and user first name "José" is displayed
    expect(wrapper.text()).not.toContain('Iniciar Sesión');
    expect(wrapper.text()).toContain('José');
    expect(wrapper.text()).toContain('Reservar');

    // Click dropdown button to open menu
    const dropdownButton = wrapper.find('button');
    await dropdownButton.trigger('click');

    // Verify dropdown menu options: Mi perfil, Mis reservas, Cerrar sesión
    expect(wrapper.text()).toContain('Mi perfil');
    expect(wrapper.text()).toContain('Mis reservas');
    expect(wrapper.text()).toContain('Cerrar sesión');
  });

  it('calls authStore.logout when clicking "Cerrar sesión"', async () => {
    const wrapper = mount(AppHeader, {
      global: {
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              auth: {
                user: {
                  id: 'usr-1',
                  nombre: 'José Soto',
                  email: 'jose@test.com',
                  rol: 'CLIENTE',
                },
                initialized: true,
              },
            },
          }),
        ],
        stubs: {
          RouterLink: {
            template: '<a><slot /></a>',
          },
        },
      },
    });

    const authStore = useAuthStore();
    await flushPromises();

    // Open dropdown
    const dropdownButton = wrapper.find('button');
    await dropdownButton.trigger('click');

    // Find and click Logout button
    const logoutBtn = wrapper.findAll('button').find((b) => b.text().includes('Cerrar sesión'));
    expect(logoutBtn).toBeDefined();

    await logoutBtn!.trigger('click');

    expect(authStore.logout).toHaveBeenCalled();
  });
});
