import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { createRouter, createMemoryHistory } from 'vue-router';
import Perfil from './Perfil.vue';
import { useAuthStore } from '../stores/auth';
import * as apiModule from '../lib/api';

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual('../lib/api');
  return {
    ...actual,
    apiFetch: vi.fn(),
  };
});

describe('Perfil.vue Component Unit Tests', () => {
  let router: any;

  beforeEach(() => {
    vi.clearAllMocks();

    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
        { path: '/login', name: 'login', component: { template: '<div>Login</div>' } },
        { path: '/perfil', name: 'perfil', component: Perfil },
      ],
    });

    (apiModule.apiFetch as any).mockResolvedValue({
      id: 'usr-123',
      nombre: 'Juan Pérez',
      email: 'juan@test.com',
      telefono: '+51987654321',
      rol: 'CLIENTE',
    });
  });

  it('should load user data on mount and populate inputs', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);
    authStore.setUser({
      id: 'usr-123',
      nombre: 'Juan Pérez',
      email: 'juan@test.com',
      telefono: '+51987654321',
      rol: 'CLIENTE',
    });

    const wrapper = mount(Perfil, {
      global: {
        plugins: [pinia, router],
      },
    });

    await flushPromises();

    expect((wrapper.find('input#nombre').element as HTMLInputElement).value).toBe('Juan Pérez');
    expect((wrapper.find('input#email').element as HTMLInputElement).value).toBe('juan@test.com');
    expect((wrapper.find('input#telefono').element as HTMLInputElement).value).toBe('+51987654321');
  });

  it('should render success banner when PATCH succeeds and update authStore', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);

    (apiModule.apiFetch as any).mockImplementation((url: string, opts: any) => {
      if (opts?.method === 'PATCH') {
        return Promise.resolve({
          id: 'usr-123',
          nombre: 'Juan Actualizado',
          email: 'nuevo.juan@test.com',
          telefono: '+51999888777',
          rol: 'CLIENTE',
        });
      }
      return Promise.resolve({
        id: 'usr-123',
        nombre: 'Juan Pérez',
        email: 'juan@test.com',
        telefono: '+51987654321',
        rol: 'CLIENTE',
      });
    });

    const wrapper = mount(Perfil, {
      global: {
        plugins: [pinia, router],
      },
    });

    await flushPromises();

    await wrapper.find('input#nombre').setValue('Juan Actualizado');
    await wrapper.find('input#email').setValue('nuevo.juan@test.com');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(wrapper.text()).toContain('Perfil actualizado correctamente.');
    expect(authStore.user?.nombre).toBe('Juan Actualizado');
    expect(authStore.user?.email).toBe('nuevo.juan@test.com');
  });

  it('should render error alert banner when email is duplicate (409 Conflict)', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });

    (apiModule.apiFetch as any).mockImplementation((url: string, opts: any) => {
      if (opts?.method === 'PATCH') {
        return Promise.reject(
          new apiModule.ApiError(
            409,
            'EMAIL_ALREADY_EXISTS',
            'El correo electrónico ya está registrado por otro usuario.',
          ),
        );
      }
      return Promise.resolve({
        id: 'usr-123',
        nombre: 'Juan Pérez',
        email: 'juan@test.com',
        telefono: '+51987654321',
        rol: 'CLIENTE',
      });
    });

    const wrapper = mount(Perfil, {
      global: {
        plugins: [pinia, router],
      },
    });

    await flushPromises();

    await wrapper.find('input#email').setValue('duplicado@test.com');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('[role="alert"]').text()).toContain(
      'El correo electrónico ya está registrado por otro usuario.',
    );
  });
});
