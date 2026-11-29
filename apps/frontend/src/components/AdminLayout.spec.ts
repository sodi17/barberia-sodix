import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { reactive } from 'vue';
import AdminLayout from './AdminLayout.vue';
import { useAuthStore } from '../stores/auth';

const mockRoute = reactive({
  path: '/admin/calendario',
  query: {},
  params: {},
});

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: vi.fn() }),
}));

describe('T-078: AdminLayout.vue Component Tests (Desktop Sidebar & Mobile Drawer)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockRoute.path = '/admin/calendario';
    vi.restoreAllMocks();
  });

  it('1. Renders admin sidebar with all navigation links and default slot content', () => {
    const authStore = useAuthStore();
    authStore.user = {
      id: 'usr-admin-1',
      nombre: 'Administrador Principal',
      email: 'admin@sodix.com',
      telefono: '999888777',
      rol: 'ADMINISTRADOR',
    };

    const wrapper = mount(AdminLayout, {
      slots: {
        default: '<div data-testid="contenido-test">Contenido de la vista admin</div>',
      },
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="to"><slot /></a>',
          },
        },
      },
    });

    expect(wrapper.find('[data-testid="sidebar-admin"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="contenido-test"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('Contenido de la vista admin');

    // Comprobar que los enlaces a las 8 secciones de administración existan
    expect(wrapper.find('[data-testid="nav-link-calendario"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="nav-link-reservas"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="nav-link-servicios"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="nav-link-empleados"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="nav-link-clientes"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="nav-link-reportes"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="nav-link-excepciones"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="nav-link-configuracion"]').exists()).toBe(true);
  });

  it('2. Opens and closes mobile drawer on hamburger button and backdrop click', async () => {
    const wrapper = mount(AdminLayout, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="to"><slot /></a>',
          },
        },
      },
    });

    // Inicialmente el drawer está cerrado
    expect(wrapper.find('[data-testid="backdrop-drawer-admin"]').exists()).toBe(false);

    // Clic en hamburguesa móvil
    await wrapper.find('[data-testid="btn-abrir-drawer-admin"]').trigger('click');
    expect(wrapper.find('[data-testid="backdrop-drawer-admin"]').exists()).toBe(true);

    // Clic en el backdrop para cerrar
    await wrapper.find('[data-testid="backdrop-drawer-admin"]').trigger('click');
    expect(wrapper.find('[data-testid="backdrop-drawer-admin"]').exists()).toBe(false);
  });

  it('3. Closes drawer when pressing Escape key', async () => {
    const wrapper = mount(AdminLayout, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="to"><slot /></a>',
          },
        },
      },
    });

    await wrapper.find('[data-testid="btn-abrir-drawer-admin"]').trigger('click');
    expect(wrapper.find('[data-testid="backdrop-drawer-admin"]').exists()).toBe(true);

    // Disparar evento de tecla Escape
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="backdrop-drawer-admin"]').exists()).toBe(false);
  });
});
