import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import AdminConfiguracion from './AdminConfiguracion.vue';

describe('AdminConfiguracion.vue (T-073, F-41, F-42, RN-13-bis)', () => {
  const mockConfig = {
    tipoAbono: 'PORCENTAJE',
    porcentajeAbono: 50,
    montoFijoAbono: 20,
    anticipacionMinimaHoras: 2,
    horizonteMaximoDias: 30,
    limiteCancelacionHoras: 2,
    ventanaReservaTemporalMinutos: 15,
    permitirPagoEnLocalReservaManual: true,
    accionCancelacionTardia: 'BLOQUEAR',
    tipoPenalizacionCancelacion: 'PORCENTAJE',
    porcentajePenalizacionCancelacion: 50,
    montoFijoPenalizacionCancelacion: 15,
  };

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockConfig,
      }),
    );
  });

  it('renderiza la configuración cargada desde el backend', async () => {
    const wrapper = mount(AdminConfiguracion);

    await new Promise((r) => setTimeout(r, 50));
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('Configuración del Sistema');
    expect(wrapper.find('[data-testid="input-porcentaje-abono"]').exists()).toBe(true);
    const inputPct = wrapper.find<HTMLInputElement>('[data-testid="input-porcentaje-abono"]');
    expect(Number(inputPct.element.value)).toBe(50);
  });

  it('permite alternar entre modalidad PORCENTAJE y MONTO_FIJO', async () => {
    const wrapper = mount(AdminConfiguracion);

    await new Promise((r) => setTimeout(r, 50));
    await wrapper.vm.$nextTick();

    // Cambiar a MONTO_FIJO
    const opcionFijo = wrapper.find('[data-testid="opcion-abono-monto-fijo"]');
    await opcionFijo.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="seccion-input-monto-fijo"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="input-monto-fijo-abono"]').exists()).toBe(true);
  });

  it('envía los cambios al backend con PATCH /api/admin/configuracion', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockConfig,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...mockConfig,
          porcentajeAbono: 75,
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(AdminConfiguracion);
    await new Promise((r) => setTimeout(r, 50));
    await wrapper.vm.$nextTick();

    const inputPct = wrapper.find<HTMLInputElement>('[data-testid="input-porcentaje-abono"]');
    await inputPct.setValue(75);
    await wrapper.vm.$nextTick();

    const btnGuardar = wrapper.find('[data-testid="btn-guardar-config"]');
    expect(btnGuardar.attributes('disabled')).toBeUndefined();

    await btnGuardar.trigger('click');
    await new Promise((r) => setTimeout(r, 50));
    await wrapper.vm.$nextTick();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/configuracion',
      expect.objectContaining({
        method: 'PATCH',
      }),
    );
  });

  it('permite alternar entre BLOQUEAR y PERMITIR_CON_PENALIZACION para cancelación tardía', async () => {
    const wrapper = mount(AdminConfiguracion);

    await new Promise((r) => setTimeout(r, 50));
    await wrapper.vm.$nextTick();

    // Inicialmente BLOQUEAR
    expect(wrapper.find('[data-testid="opcion-cancelacion-bloquear"]').exists()).toBe(true);

    // Cambiar a PERMITIR_CON_PENALIZACION
    const opcionPenalizacion = wrapper.find('[data-testid="opcion-cancelacion-penalizacion"]');
    await opcionPenalizacion.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="seccion-detalle-penalizacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="input-porcentaje-penalizacion"]').exists()).toBe(true);

    // Cambiar a MONTO_FIJO
    const opcionMontoFijo = wrapper.find('[data-testid="opcion-penalizacion-monto-fijo"]');
    await opcionMontoFijo.trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="input-monto-fijo-penalizacion"]').exists()).toBe(true);
  });
});
