import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import ReservaEstadoBadge from './ReservaEstadoBadge.vue';

describe('T-049: ReservaEstadoBadge.vue Unit Tests', () => {
  it('renders CONFIRMADA with green background, text Confirmada and pulse dot', () => {
    const wrapper = mount(ReservaEstadoBadge, {
      props: { estado: 'CONFIRMADA' },
    });

    expect(wrapper.text()).toBe('Confirmada');
    expect(wrapper.classes()).toContain('text-emerald-400');
    expect(wrapper.classes()).toContain('border-emerald-500/30');
    expect(wrapper.find('.animate-pulse').exists()).toBe(true);
  });

  it('renders PENDIENTE_PAGO with amber background and text Pendiente de pago', () => {
    const wrapper = mount(ReservaEstadoBadge, {
      props: { estado: 'PENDIENTE_PAGO' },
    });

    expect(wrapper.text()).toBe('Pendiente de pago');
    expect(wrapper.classes()).toContain('text-amber-300');
    expect(wrapper.classes()).toContain('border-amber-500/30');
  });

  it('renders COMPLETADA with neutral zinc background and text Completada', () => {
    const wrapper = mount(ReservaEstadoBadge, {
      props: { estado: 'COMPLETADA' },
    });

    expect(wrapper.text()).toBe('Completada');
    expect(wrapper.classes()).toContain('text-zinc-300');
    expect(wrapper.classes()).toContain('border-zinc-500/30');
  });

  it('renders CANCELADA with danger rose background and text Cancelada', () => {
    const wrapper = mount(ReservaEstadoBadge, {
      props: { estado: 'CANCELADA' },
    });

    expect(wrapper.text()).toBe('Cancelada');
    expect(wrapper.classes()).toContain('text-rose-400');
    expect(wrapper.classes()).toContain('border-rose-500/30');
  });

  it('renders NO_SHOW with danger rose background and text No asistió', () => {
    const wrapper = mount(ReservaEstadoBadge, {
      props: { estado: 'NO_SHOW' },
    });

    expect(wrapper.text()).toBe('No asistió');
    expect(wrapper.classes()).toContain('text-rose-400');
    expect(wrapper.classes()).toContain('border-rose-500/30');
  });
});
