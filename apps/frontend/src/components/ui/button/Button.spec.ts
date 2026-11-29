import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Button from './Button.vue';

describe('Button.vue', () => {
  it('renders slot content correctly', () => {
    const wrapper = mount(Button, {
      slots: {
        default: 'Reservar Cita',
      },
    });

    expect(wrapper.text()).toContain('Reservar Cita');
  });

  it('applies default primary styles', () => {
    const wrapper = mount(Button, {
      slots: {
        default: 'Click me',
      },
    });

    expect(wrapper.classes()).toContain('bg-primary');
  });
});
