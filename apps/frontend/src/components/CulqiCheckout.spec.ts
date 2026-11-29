import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import CulqiCheckout from './CulqiCheckout.vue';

describe('T-044: CulqiCheckout.vue Component Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    (window as any).Culqi = undefined;
    (window as any).culqi = undefined;
  });

  it('renders payment summary with montoAbono and saldoPendiente correctly', () => {
    const wrapper = mount(CulqiCheckout, {
      props: {
        montoAbono: 17.5,
        saldoPendiente: 17.5,
        precioTotal: 35.0,
      },
    });

    expect(wrapper.text()).toContain('S/ 35.00');
    expect(wrapper.text()).toContain('S/ 17.50');
    expect(wrapper.find('#btn-pagar-culqi').text()).toContain('Pagar S/ 17.50 con Culqi');
  });

  it('disables button and displays "Procesando..." when loading prop is true', () => {
    const wrapper = mount(CulqiCheckout, {
      props: {
        montoAbono: 35.0,
        loading: true,
      },
    });

    const btn = wrapper.find('#btn-pagar-culqi');
    expect(btn.attributes('disabled')).toBeDefined();
    expect(btn.text()).toContain('Procesando...');
    expect(btn.find('svg.animate-spin').exists()).toBe(true);
  });

  it('opens Culqi checkout with correct settings and enters processing state on click', async () => {
    const mockCulqi = {
      publicKey: '',
      settings: vi.fn(),
      options: vi.fn(),
      open: vi.fn(),
    };
    (window as any).Culqi = mockCulqi;

    const wrapper = mount(CulqiCheckout, {
      props: {
        montoAbono: 35.0,
        publicKey: 'pk_test_mock_12345',
      },
    });

    const btn = wrapper.find('#btn-pagar-culqi');
    await btn.trigger('click');

    expect(mockCulqi.publicKey).toBe('pk_test_mock_12345');
    expect(mockCulqi.settings).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'PEN',
        amount: 3500, // 35 * 100 centavos
      }),
    );
    expect(mockCulqi.open).toHaveBeenCalled();
    expect(btn.text()).toContain('Procesando...');
    expect(btn.attributes('disabled')).toBeDefined();
  });

  it('emits token event when global culqi() callback is triggered by SDK', async () => {
    const mockCulqi = {
      publicKey: '',
      settings: vi.fn(),
      options: vi.fn(),
      open: vi.fn(),
      token: { id: 'tkn_test_culqi_98765' },
    };
    (window as any).Culqi = mockCulqi;

    const wrapper = mount(CulqiCheckout, {
      props: {
        montoAbono: 35.0,
      },
    });

    // Simular que el SDK de Culqi ejecuta window.culqi()
    (window as any).culqi();

    const tokenEvents = wrapper.emitted('token');
    expect(tokenEvents).toBeDefined();
    expect(tokenEvents![0]![0]).toEqual({
      id: 'tkn_test_culqi_98765',
      raw: { id: 'tkn_test_culqi_98765' },
    });
  });

  it('handles error from Culqi, displays error message, and re-enables button', async () => {
    const mockCulqi = {
      publicKey: '',
      settings: vi.fn(),
      options: vi.fn(),
      open: vi.fn(),
      error: {
        user_message: 'La tarjeta no tiene fondos suficientes.',
      },
    };
    (window as any).Culqi = mockCulqi;

    const wrapper = mount(CulqiCheckout, {
      props: {
        montoAbono: 35.0,
      },
    });

    // Iniciar pago
    await wrapper.find('#btn-pagar-culqi').trigger('click');
    expect(wrapper.find('#btn-pagar-culqi').attributes('disabled')).toBeDefined();

    // Simular error de Culqi
    (window as any).culqi();
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('La tarjeta no tiene fondos suficientes.');
    expect(wrapper.emitted('error')).toBeTruthy();
    // El botón vuelve a habilitarse para permitir reintentar
    expect(wrapper.find('#btn-pagar-culqi').attributes('disabled')).toBeUndefined();
    expect(wrapper.find('#btn-pagar-culqi').text()).toContain('Pagar S/ 35.00 con Culqi');
  });
});
