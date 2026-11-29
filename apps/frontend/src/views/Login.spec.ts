import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { createRouter, createMemoryHistory } from 'vue-router';
import Login from './Login.vue';
import { useAuthStore } from '../stores/auth';

describe('Login.vue Component Unit Tests', () => {
  let router: any;

  beforeEach(() => {
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
        { path: '/login', name: 'login', component: Login },
        { path: '/registro', name: 'registro', component: { template: '<div>Registro</div>' } },
        { path: '/mis-reservas', name: 'mis-reservas', component: { template: '<div>Reservas</div>' } },
        { path: '/admin/calendario', name: 'admin-calendario', component: { template: '<div>Admin</div>' } },
        { path: '/panel/agenda', name: 'panel-agenda', component: { template: '<div>Agenda</div>' } },
      ],
    });
  });

  it('should render form with email and password inputs and submit button', async () => {
    const wrapper = mount(Login, {
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false }), router],
      },
    });

    expect(wrapper.find('input#email').exists()).toBe(true);
    expect(wrapper.find('input#password').exists()).toBe(true);
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true);
  });

  it('should display validation error when submitting empty form', async () => {
    const wrapper = mount(Login, {
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false }), router],
      },
    });

    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(wrapper.text()).toContain('Email inválido');
  });

  it('should handle successful login and redirect according to user role', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);

    const loginSpy = vi.fn().mockResolvedValue({
      id: 'usr-1',
      nombre: 'Pedro',
      email: 'pedro@test.com',
      telefono: null,
      rol: 'CLIENTE',
    });
    authStore.login = loginSpy;

    const pushSpy = vi.spyOn(router, 'push');

    const wrapper = mount(Login, {
      global: {
        plugins: [pinia, router],
      },
    });

    await wrapper.find('input#email').setValue('pedro@test.com');
    await wrapper.find('input#password').setValue('Password123!');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(loginSpy).toHaveBeenCalledWith({
      email: 'pedro@test.com',
      password: 'Password123!',
    });
    expect(pushSpy).toHaveBeenCalledWith('/');
  });

  it('should redirect ADMINISTRADOR to / upon login', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);

    authStore.login = vi.fn().mockResolvedValue({
      id: 'admin-1',
      nombre: 'Admin Sodix',
      email: 'admin@sodix.pe',
      rol: 'ADMINISTRADOR',
    });

    const pushSpy = vi.spyOn(router, 'push');

    const wrapper = mount(Login, {
      global: {
        plugins: [pinia, router],
      },
    });

    await wrapper.find('input#email').setValue('admin@sodix.pe');
    await wrapper.find('input#password').setValue('AdminPass123!');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(pushSpy).toHaveBeenCalledWith('/');
  });

  it('should redirect PELUQUERO to /panel/agenda upon login', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);

    authStore.login = vi.fn().mockResolvedValue({
      id: 'barber-1',
      nombre: 'Carlos Peluquero',
      email: 'carlos@sodix.pe',
      rol: 'PELUQUERO',
    });

    const pushSpy = vi.spyOn(router, 'push');

    const wrapper = mount(Login, {
      global: {
        plugins: [pinia, router],
      },
    });

    await wrapper.find('input#email').setValue('carlos@sodix.pe');
    await wrapper.find('input#password').setValue('BarberPass123!');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(pushSpy).toHaveBeenCalledWith('/panel/agenda');
  });

  it('should render error alert banner when login fails with 401 or 429', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);

    authStore.login = vi.fn().mockRejectedValue({
      message: 'Correo o contraseña incorrectos.',
    });

    const wrapper = mount(Login, {
      global: {
        plugins: [pinia, router],
      },
    });

    await wrapper.find('input#email').setValue('wrong@test.com');
    await wrapper.find('input#password').setValue('WrongPass');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('[role="alert"]').text()).toContain('Correo o contraseña incorrectos.');
  });
});
