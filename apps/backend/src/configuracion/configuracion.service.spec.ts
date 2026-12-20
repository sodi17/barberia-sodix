import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConfiguracionService } from './configuracion.service';
import { ConfiguracionRepository } from './configuracion.repository';

describe('T-043: ConfiguracionService Unit Tests', () => {
  let service: ConfiguracionService;
  let repoMock: Partial<Record<keyof ConfiguracionRepository, any>>;

  beforeEach(() => {
    repoMock = {
      obtenerValor: vi.fn(),
      actualizarValor: vi.fn(),
    };
    service = new ConfiguracionService(repoMock as unknown as ConfiguracionRepository);
  });

  describe('obtenerPorcentajeAbono', () => {
    it('returns parsed number when valid in repository', async () => {
      repoMock.obtenerValor.mockResolvedValueOnce('50');
      const pct = await service.obtenerPorcentajeAbono();
      expect(pct).toBe(50);
      expect(repoMock.obtenerValor).toHaveBeenCalledWith('porcentaje_abono');
    });

    it('returns 100 default when value not found', async () => {
      repoMock.obtenerValor.mockResolvedValueOnce(undefined);
      const pct = await service.obtenerPorcentajeAbono();
      expect(pct).toBe(100);
    });

    it('returns 100 default when value is invalid or out of range', async () => {
      repoMock.obtenerValor.mockResolvedValueOnce('invalid_string');
      expect(await service.obtenerPorcentajeAbono()).toBe(100);

      repoMock.obtenerValor.mockResolvedValueOnce('-10');
      expect(await service.obtenerPorcentajeAbono()).toBe(100);

      repoMock.obtenerValor.mockResolvedValueOnce('150');
      expect(await service.obtenerPorcentajeAbono()).toBe(100);
    });
  });

  describe('calcularMontoAbono', () => {
    it('calculates 100% full payment (montoAbono = precio, saldo = 0)', () => {
      const result = service.calcularMontoAbono(35.0, 100);
      expect(result.montoAbono).toBe(35.0);
      expect(result.saldoPendiente).toBe(0.0);
    });

    it('calculates 50% split payment (montoAbono = 17.50, saldo = 17.50)', () => {
      const result = service.calcularMontoAbono(35.0, 50);
      expect(result.montoAbono).toBe(17.5);
      expect(result.saldoPendiente).toBe(17.5);
      expect(result.montoAbono + result.saldoPendiente).toBe(35.0);
    });

    it('handles complex decimals (33.33 at 50%) without float precision error', () => {
      const result = service.calcularMontoAbono('33.33', 50);
      expect(result.montoAbono).toBe(16.67);
      expect(result.saldoPendiente).toBe(16.66);
      expect(result.montoAbono + result.saldoPendiente).toBe(33.33);
    });

    it('handles 0% abono', () => {
      const result = service.calcularMontoAbono(50.0, 0);
      expect(result.montoAbono).toBe(0.0);
      expect(result.saldoPendiente).toBe(50.0);
    });

    it('handles invalid or negative prices safely', () => {
      const res1 = service.calcularMontoAbono(-10, 50);
      expect(res1).toEqual({ montoAbono: 0, saldoPendiente: 0 });

      const res2 = service.calcularMontoAbono('not_a_number', 50);
      expect(res2).toEqual({ montoAbono: 0, saldoPendiente: 0 });
    });

    it('calculates fixed amount abono correctly with MONTO_FIJO', () => {
      // S/ 50 service price, S/ 20 fixed deposit -> S/ 20 abono, S/ 30 saldo
      const res1 = service.calcularMontoAbono(50.0, {
        tipoAbono: 'MONTO_FIJO',
        montoFijoAbono: 20.0,
      });
      expect(res1.montoAbono).toBe(20.0);
      expect(res1.saldoPendiente).toBe(30.0);
      expect(res1.montoAbono + res1.saldoPendiente).toBe(50.0);

      // S/ 15 service price, S/ 20 fixed deposit -> capped at S/ 15 abono, S/ 0 saldo
      const res2 = service.calcularMontoAbono(15.0, {
        tipoAbono: 'MONTO_FIJO',
        montoFijoAbono: 20.0,
      });
      expect(res2.montoAbono).toBe(15.0);
      expect(res2.saldoPendiente).toBe(0.0);
    });
  });

  describe('T-073: Admin Configuration Methods', () => {
    it('obtenerConfiguracionAdmin maps raw values correctly and sets defaults', async () => {
      repoMock.obtenerTodas = vi.fn().mockResolvedValueOnce({
        tipo_abono: 'MONTO_FIJO',
        porcentaje_abono: '50',
        monto_fijo_abono: '25.50',
        anticipacion_minima_horas: '3',
        horizonte_maximo_dias: '15',
        limite_cancelacion_horas: '4',
        ventana_reserva_temporal_minutos: '10',
        permitir_pago_en_local_reserva_manual: 'true',
      });

      const config = await service.obtenerConfiguracionAdmin();
      expect(config).toEqual({
        tipoAbono: 'MONTO_FIJO',
        porcentajeAbono: 50,
        montoFijoAbono: 25.5,
        anticipacionMinimaHoras: 3,
        horizonteMaximoDias: 15,
        limiteCancelacionHoras: 4,
        ventanaReservaTemporalMinutos: 10,
        permitirPagoEnLocalReservaManual: true,
        accionCancelacionTardia: 'BLOQUEAR',
        tipoPenalizacionCancelacion: 'PORCENTAJE',
        porcentajePenalizacionCancelacion: 50,
        montoFijoPenalizacionCancelacion: 15,
        tipoComisionBarbero: 'PORCENTAJE',
        porcentajeComisionBarbero: 0,
        montoFijoComisionBarbero: 0,
      });
    });

    it('actualizarConfiguracionAdmin transforms camelCase to snake_case and calls repository', async () => {
      repoMock.actualizarValores = vi.fn().mockResolvedValueOnce(undefined);
      repoMock.obtenerTodas = vi.fn().mockResolvedValueOnce({
        tipo_abono: 'PORCENTAJE',
        porcentaje_abono: '50',
        monto_fijo_abono: '20.00',
        anticipacion_minima_horas: '2',
        horizonte_maximo_dias: '30',
        limite_cancelacion_horas: '2',
        ventana_reserva_temporal_minutos: '15',
        permitir_pago_en_local_reserva_manual: 'false',
      });

      const updated = await service.actualizarConfiguracionAdmin({
        tipoAbono: 'PORCENTAJE',
        porcentajeAbono: 50,
      });

      expect(repoMock.actualizarValores).toHaveBeenCalledWith({
        tipo_abono: 'PORCENTAJE',
        porcentaje_abono: '50',
      });
      expect(updated.porcentajeAbono).toBe(50);
    });
  });

  describe('calcularDesgloseCancelacion (Reglas de Cancelación y Redondeo)', () => {
    const baseConfig = {
      tipoAbono: 'PORCENTAJE' as const,
      porcentajeAbono: 100,
      montoFijoAbono: 20,
      anticipacionMinimaHoras: 1,
      horizonteMaximoDias: 60,
      limiteCancelacionHoras: 2,
      ventanaReservaTemporalMinutos: 10,
      permitirPagoEnLocalReservaManual: true,
      accionCancelacionTardia: 'PERMITIR_CON_PENALIZACION' as const,
      tipoPenalizacionCancelacion: 'PORCENTAJE' as const,
      porcentajePenalizacionCancelacion: 50,
      montoFijoPenalizacionCancelacion: 15,
    };

    it('Cancelación anticipada devuelve el 100% íntegro al cliente', () => {
      const res = service.calcularDesgloseCancelacion(40.0, false, baseConfig);
      expect(res.esTardia).toBe(false);
      expect(res.montoReembolsado).toBe(40.0);
      expect(res.montoRetenido).toBe(0.0);
      expect(res.montoReembolsado + res.montoRetenido).toBe(40.0);
    });

    it('Cancelación tardía con BLOQUEAR devuelve acción BLOQUEAR', () => {
      const configBloquear = { ...baseConfig, accionCancelacionTardia: 'BLOQUEAR' as const };
      const res = service.calcularDesgloseCancelacion(40.0, true, configBloquear);
      expect(res.esTardia).toBe(true);
      expect(res.accion).toBe('BLOQUEAR');
      expect(res.montoReembolsado).toBe(0.0);
    });

    it('Cancelación tardía porcentual aplica 50% de penalización y devuelve 50%', () => {
      const res = service.calcularDesgloseCancelacion(40.0, true, baseConfig);
      expect(res.esTardia).toBe(true);
      expect(res.montoRetenido).toBe(20.0);
      expect(res.montoReembolsado).toBe(20.0);
      expect(res.montoReembolsado + res.montoRetenido).toBe(40.0);
    });

    it('Aplica regla de redondeo a favor de la barbería (Math.floor en devolución): S/ 23.30 -> S/ 23.00 devuelto', () => {
      // Abono S/ 33.30 con 30% penalización: 33.30 * 0.70 = 23.31 -> Math.floor = 23.00
      const config30 = { ...baseConfig, porcentajePenalizacionCancelacion: 30 };
      const res = service.calcularDesgloseCancelacion(33.3, true, config30);
      expect(res.montoReembolsado).toBe(23.0);
      expect(res.montoRetenido).toBe(10.3);
      expect(res.montoReembolsado + res.montoRetenido).toBe(33.3);
    });

    it('Aplica regla de redondeo a favor de la barbería: S/ 23.80 -> S/ 23.00 devuelto', () => {
      // Abono S/ 34.00 con 30% penalización: 34.00 * 0.70 = 23.80 -> Math.floor = 23.00
      const config30 = { ...baseConfig, porcentajePenalizacionCancelacion: 30 };
      const res = service.calcularDesgloseCancelacion(34.0, true, config30);
      expect(res.montoReembolsado).toBe(23.0);
      expect(res.montoRetenido).toBe(11.0);
      expect(res.montoReembolsado + res.montoRetenido).toBe(34.0);
    });

    it('Cancelación tardía con MONTO_FIJO (S/ 15.00) en abono de S/ 50.00 -> retiene 15, devuelve 35', () => {
      const configFijo = {
        ...baseConfig,
        tipoPenalizacionCancelacion: 'MONTO_FIJO' as const,
        montoFijoPenalizacionCancelacion: 15.0,
      };
      const res = service.calcularDesgloseCancelacion(50.0, true, configFijo);
      expect(res.montoRetenido).toBe(15.0);
      expect(res.montoReembolsado).toBe(35.0);
      expect(res.montoReembolsado + res.montoRetenido).toBe(50.0);
    });

    it('Cancelación tardía con MONTO_FIJO mayor al abono (S/ 15.00 en abono S/ 12.00) aplica TOPE (retiene 12, devuelve 0)', () => {
      const configFijo = {
        ...baseConfig,
        tipoPenalizacionCancelacion: 'MONTO_FIJO' as const,
        montoFijoPenalizacionCancelacion: 15.0,
      };
      const res = service.calcularDesgloseCancelacion(12.0, true, configFijo);
      expect(res.montoRetenido).toBe(12.0);
      expect(res.montoReembolsado).toBe(0.0);
      expect(res.montoReembolsado + res.montoRetenido).toBe(12.0);
    });

    it('Cancelación con abono de S/ 0.00 (pago en local) no genera montos negativos ni errores', () => {
      const res = service.calcularDesgloseCancelacion(0.0, true, baseConfig);
      expect(res.montoRetenido).toBe(0.0);
      expect(res.montoReembolsado).toBe(0.0);
    });
  });
});
