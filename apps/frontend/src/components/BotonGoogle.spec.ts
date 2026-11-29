import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import BotonGoogle from './BotonGoogle.vue';

describe('BotonGoogle.vue Component Tests', () => {
  it('should render link pointing to /api/auth/google', () => {
    const wrapper = mount(BotonGoogle);
    const link = wrapper.find('a');

    expect(link.exists()).toBe(true);
    expect(link.attributes('href')).toBe('/api/auth/google');
    expect(wrapper.text()).toContain('Continuar con Google');
  });
});
