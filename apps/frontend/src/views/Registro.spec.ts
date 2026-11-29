import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import { createRouter, createMemoryHistory } from 'vue-router';
import Registro from './Registro.vue';
import { useAuthStore } from '../stores/auth';

describe('Registro.vue Component Unit Tests', () => {
  let router: any;

  beforeEach(() => {
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
        { path: '/login', name: 'login', component: { template: '<div>Login</div>' } },
        { path: '/registro', name: 'registro', component: Registro },
        { path: '/mis-reservas', name: 'mis-reservas', component: { template: '<div>Reservas</div>' } },
      ],
    });
  });

  it('should render form with nombre, email, telefono and password inputs', async () => {
    const wrapper = mount(Registro, {
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false }), router],
      },
    });

    expect(wrapper.find('input#nombre').exists()).toBe(true);
    expect(wrapper.find('input#email').exists()).toBe(true);
    expect(wrapper.find('input#telefono').exists()).toBe(true);
    expect(wrapper.find('input#password').exists()).toBe(true);
  });

  it('should call authStore.registro and authStore.login on successful submission', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);

    authStore.registro = vi.fn().mockResolvedValue({
      id: 'usr-new',
      nombre: 'Nuevo Usuario',
      email: 'nuevo@test.com',
      telefono: '+51987654321',
      rol: 'CLIENTE',
    });

    authStore.login = vi.fn().mockResolvedValue({
      id: 'usr-new',
      nombre: 'Nuevo Usuario',
      email: 'nuevo@test.com',
      telefono: '+51987654321',
      rol: 'CLIENTE',
    });

    const wrapper = mount(Registro, {
      global: {
        plugins: [pinia, router],
      },
    });

    await wrapper.find('input#nombre').setValue('Nuevo Usuario');
    await wrapper.find('input#email').setValue('nuevo@test.com');
    await wrapper.find('input#telefono').setValue('+51987654321');
    await wrapper.find('input#password').setValue('Password123!');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(authStore.registro).toHaveBeenCalledWith({
      nombre: 'Nuevo Usuario',
      email: 'nuevo@test.com',
      telefono: '+51987654321',
      password: 'Password123!',
    });
    expect(authStore.login).toHaveBeenCalledWith({
      email: 'nuevo@test.com',
      password: 'Password123!',
    });
  });

  it('should display error alert when email already exists', async () => {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
    const authStore = useAuthStore(pinia);

    authStore.registro = vi.fn().mockImplementation(() => {
      return Promise.reject({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'El correo electrónico ya está registrado.',
      });
    });

    const wrapper = mount(Registro, {
      global: {
        plugins: [pinia, router],
      },
    });

    await wrapper.find('input#nombre').setValue('Usuario Duplicado');
    await wrapper.find('input#email').setValue('duplicado@test.com');
    await wrapper.find('input#telefono').setValue('+51987654321');
    await wrapper.find('input#password').setValue('Password123!');
    await (wrapper.vm as any).onSubmit();
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('[role="alert"]').text()).toContain('El correo electrónico ingresado ya está registrado.');
  });
});
