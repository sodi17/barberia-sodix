import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { reactive } from 'vue';
import BottomNav from './BottomNav.vue';
import { useAuthStore } from '../stores/auth';

const mockRoute = reactive({
  path: '/',
  query: {},
  params: {},
});

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: vi.fn() }),
}));

describe('T-078: BottomNav.vue Component Tests (Mobile Navigation Bar)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockRoute.path = '/';
  });

  it('1. Renders 5 navigation items on public routes', () => {
    mockRoute.path = '/';
    const wrapper = mount(BottomNav, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="typeof to === \'string\' ? to : to.path"><slot /></a>',
          },
        },
      },
    });

    expect(wrapper.find('[data-testid="bottom-nav-mobile"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-nav-inicio"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-nav-servicios"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-nav-reservar"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-nav-mis-reservas"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-nav-perfil"]').exists()).toBe(true);
  });

  it('2. Does NOT render BottomNav on /admin routes', () => {
    mockRoute.path = '/admin/calendario';
    const wrapper = mount(BottomNav, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="to"><slot /></a>',
          },
        },
      },
    });

    expect(wrapper.find('[data-testid="bottom-nav-mobile"]').exists()).toBe(false);
  });

  it('3. Does NOT render BottomNav on /panel routes (barber portal)', () => {
    mockRoute.path = '/panel/agenda';
    const wrapper = mount(BottomNav, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="to"><slot /></a>',
          },
        },
      },
    });

    expect(wrapper.find('[data-testid="bottom-nav-mobile"]').exists()).toBe(false);
  });

  it('4. Navigates correctly for unauthenticated vs authenticated user', () => {
    const authStore = useAuthStore();
    authStore.user = null;

    const wrapper = mount(BottomNav, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="typeof to === \'object\' ? to.path : to"><slot /></a>',
          },
        },
      },
    });

    // Sin auth: enlace a perfil redirige a login
    expect(wrapper.find('[data-testid="bottom-nav-perfil"]').attributes('href')).toBe('/login');

    // Con auth: cliente va a perfil
    authStore.user = {
      id: 'usr-1',
      nombre: 'Carlos Cliente',
      email: 'carlos@test.com',
      telefono: '999888777',
      rol: 'CLIENTE',
    };
    const wrapperAuth = mount(BottomNav, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="typeof to === \'object\' ? to.path : to"><slot /></a>',
          },
        },
      },
    });

    expect(wrapperAuth.find('[data-testid="bottom-nav-perfil"]').attributes('href')).toBe('/perfil');
  });
});
