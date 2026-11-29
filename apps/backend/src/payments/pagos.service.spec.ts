import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PagosService } from './pagos.service';
import { PagosRepository } from './pagos.repository';
import { ReservasRepository } from '../reservas/reservas.repository';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import { PAYMENT_GATEWAY, type IPaymentGateway } from './payment-gateway.interface';
import { EmailService } from '../email/email.service';
import type { Selectable } from 'kysely';
import type { PagosTable, ReservasTable } from '../database/schema';

describe('T-089: PagosService Unit Tests (Reglas RN-12 a RN-17 con Nest DI)', () => {
  let service: PagosService;
  let pagosRepoMock: Partial<Record<keyof PagosRepository, any>>;
  let reservasRepoMock: Partial<Record<keyof ReservasRepository, any>>;
  let configServiceMock: Partial<Record<keyof ConfiguracionService, any>>;
  let paymentGatewayMock: Partial<Record<keyof IPaymentGateway, any>>;
  let emailServiceMock: Partial<Record<keyof EmailService, any>>;

  const clienteId = 'cliente-uuid-123';
  const clienteEmail = 'cliente@sodix.com';
  const reservaId = 'reserva-uuid-456';

  beforeEach(async () => {
    pagosRepoMock = {
      crear: vi.fn(),
      marcarAprobado: vi.fn(),
      marcarRechazado: vi.fn(),
      marcarReembolsado: vi.fn(),
      buscarPorReservaId: vi.fn(),
      buscarPorCulqiChargeId: vi.fn(),
      reiniciarIntento: vi.fn(),
      marcarAprobadoConReserva: vi.fn().mockResolvedValue(undefined),
      marcarReembolsadoConReserva: vi.fn().mockResolvedValue(undefined),
    };

    reservasRepoMock = {
      buscarPorId: vi.fn(),
      actualizarEstado: vi.fn(),
      obtenerDetallePorId: vi.fn().mockResolvedValue({
        id: reservaId,
        clienteNombre: 'Cliente Prueba',
        clienteEmail: 'cliente@sodix.com',
        servicioNombre: 'Corte Clásico',
        servicioDuracionMinutos: 30,
        peluqueroNombre: 'Carlos Barber',
        fechaHoraInicio: new Date('2026-09-25T15:00:00.000Z'),
        fechaHoraFin: new Date('2026-09-25T15:30:00.000Z'),
        precioSnapshot: '35.00',
        pagoMontoAbono: '35.00',
        pagoSaldoPendiente: '0.00',
        pagoMedioPago: 'TARJETA',
      }),
      obtenerLimiteCancelacionHoras: vi.fn().mockResolvedValue(2),
    };

    configServiceMock = {
      obtenerPorcentajeAbono: vi.fn().mockResolvedValue(100),
      obtenerConfiguracionAdmin: vi.fn().mockResolvedValue({
        tipoAbono: 'PORCENTAJE',
        porcentajeAbono: 100,
        montoFijoAbono: 20,
        anticipacionMinimaHoras: 2,
        horizonteMaximoDias: 30,
        limiteCancelacionHoras: 2,
        ventanaReservaTemporalMinutos: 15,
        permitirPagoEnLocalReservaManual: false,
      }),
      calcularMontoAbono: vi.fn().mockReturnValue({ montoAbono: 35.0, saldoPendiente: 0.0 }),
    };

    paymentGatewayMock = {
      crearCargo: vi.fn(),
      crearReembolso: vi.fn(),
      validarFirmaWebhook: vi.fn(),
    };

    emailServiceMock = {
      enviar: vi.fn().mockResolvedValue({ success: true, messageId: '<test-email-msg-id>' }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        PagosService,
        { provide: PagosRepository, useValue: pagosRepoMock },
        { provide: ReservasRepository, useValue: reservasRepoMock },
        { provide: ConfiguracionService, useValue: configServiceMock },
        { provide: PAYMENT_GATEWAY, useValue: paymentGatewayMock },
        { provide: EmailService, useValue: emailServiceMock },
      ],
    }).compile();

    service = moduleRef.get<PagosService>(PagosService);
  });

  describe('RN-12: Exigencia de abono aprobado para confirmación de reserva', () => {
    it('al recibir pago aprobado, marca atómicamente el pago como APROBADO y la reserva como CONFIRMADA', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: clienteId,
        precio_snapshot: '35.00',
        estado: 'PENDIENTE_PAGO',
      } as Selectable<ReservasTable>);

      pagosRepoMock.buscarPorReservaId.mockResolvedValueOnce(undefined);
      pagosRepoMock.crear.mockResolvedValueOnce({
        id: 'pago-nuevo-1',
        reserva_id: reservaId,
        estado: 'PENDIENTE',
        monto_abono: '35.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
      } as Selectable<PagosTable>);

      paymentGatewayMock.crearCargo.mockResolvedValueOnce({
        id: 'chr_test_aprobado_777',
        estado: 'APROBADO',
        montoCentavos: 3500,
        moneda: 'PEN',
        proveedor: 'CULQI',
      });

      const result = await service.procesarPago(clienteId, clienteEmail, {
        reservaId,
        culqiToken: 'tkn_test_exitoso',
        medioPago: 'TARJETA',
      });

      expect(pagosRepoMock.marcarAprobadoConReserva).toHaveBeenCalledWith(
        'pago-nuevo-1',
        reservaId,
        'chr_test_aprobado_777',
      );
      expect(result.estado).toBe('APROBADO');
      expect(result.culqiChargeId).toBe('chr_test_aprobado_777');
    });

    it('IDEMPOTENCIA (§3.8): si la reserva ya tiene pago APROBADO, retorna respuesta sin duplicar llamada a Culqi', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: clienteId,
        precio_snapshot: '35.00',
        estado: 'CONFIRMADA',
      } as Selectable<ReservasTable>);

      pagosRepoMock.buscarPorReservaId.mockResolvedValueOnce({
        id: 'pago-existente-1',
        reserva_id: reservaId,
        estado: 'APROBADO',
        monto_abono: '35.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
        culqi_charge_id: 'chr_test_previo_123',
      } as Selectable<PagosTable>);

      const result = await service.procesarPago(clienteId, clienteEmail, {
        reservaId,
        culqiToken: 'tkn_test_repetido',
        medioPago: 'TARJETA',
      });

      expect(paymentGatewayMock.crearCargo).not.toHaveBeenCalled();
      expect(result.estado).toBe('APROBADO');
      expect(result.culqiChargeId).toBe('chr_test_previo_123');
    });
  });

  describe('RN-13: Medios de pago soportados (TARJETA y YAPE vía único proveedor)', () => {
    it('autodetecta YAPE cuando el token de Culqi inicia con el prefijo "ype_"', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: clienteId,
        precio_snapshot: '40.00',
        estado: 'PENDIENTE_PAGO',
      } as Selectable<ReservasTable>);

      pagosRepoMock.buscarPorReservaId.mockResolvedValueOnce(undefined);
      pagosRepoMock.crear.mockResolvedValueOnce({
        id: 'pago-yape-1',
        reserva_id: reservaId,
        estado: 'PENDIENTE',
        monto_abono: '40.00',
        saldo_pendiente: '0.00',
        medio_pago: 'YAPE',
      } as Selectable<PagosTable>);

      paymentGatewayMock.crearCargo.mockResolvedValueOnce({
        id: 'chr_test_yape_888',
        estado: 'APROBADO',
        montoCentavos: 4000,
        moneda: 'PEN',
        proveedor: 'CULQI',
      });

      const result = await service.procesarPago(clienteId, clienteEmail, {
        reservaId,
        culqiToken: 'ype_live_abcdef123456',
        medioPago: 'TARJETA', // Cliente envía TARJETA pero el token es de Yape
      });

      expect(pagosRepoMock.crear).toHaveBeenCalledWith(reservaId, 35, 0, 'YAPE');
      expect(result.medioPago).toBe('YAPE');
      expect(result.estado).toBe('APROBADO');
    });

    it('procesa pago con TARJETA cuando el token inicia con "tkn_"', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: clienteId,
        precio_snapshot: '35.00',
        estado: 'PENDIENTE_PAGO',
      } as Selectable<ReservasTable>);

      pagosRepoMock.buscarPorReservaId.mockResolvedValueOnce(undefined);
      pagosRepoMock.crear.mockResolvedValueOnce({
        id: 'pago-tarjeta-1',
        reserva_id: reservaId,
        estado: 'PENDIENTE',
        monto_abono: '35.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
      } as Selectable<PagosTable>);

      paymentGatewayMock.crearCargo.mockResolvedValueOnce({
        id: 'chr_test_tarjeta_999',
        estado: 'APROBADO',
        montoCentavos: 3500,
        moneda: 'PEN',
        proveedor: 'CULQI',
      });

      const result = await service.procesarPago(clienteId, clienteEmail, {
        reservaId,
        culqiToken: 'tkn_test_card_123',
        medioPago: 'TARJETA',
      });

      expect(result.medioPago).toBe('TARJETA');
      expect(result.estado).toBe('APROBADO');
    });
  });

  describe('RN-13-bis: Parámetro global de abono configurable y snapshot', () => {
    it('calcula monto de abono y saldo pendiente según la configuración administrativa', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: clienteId,
        precio_snapshot: '100.00',
        estado: 'PENDIENTE_PAGO',
      } as Selectable<ReservasTable>);

      configServiceMock.obtenerConfiguracionAdmin.mockResolvedValueOnce({
        tipoAbono: 'PORCENTAJE',
        porcentajeAbono: 50,
        montoFijoAbono: 20,
      });

      configServiceMock.calcularMontoAbono.mockReturnValueOnce({
        montoAbono: 50.0,
        saldoPendiente: 50.0,
      });

      pagosRepoMock.buscarPorReservaId.mockResolvedValueOnce(undefined);
      pagosRepoMock.crear.mockResolvedValueOnce({
        id: 'pago-parcial-1',
        reserva_id: reservaId,
        estado: 'PENDIENTE',
        monto_abono: '50.00',
        saldo_pendiente: '50.00',
        medio_pago: 'TARJETA',
      } as Selectable<PagosTable>);

      paymentGatewayMock.crearCargo.mockResolvedValueOnce({
        id: 'chr_abono_50',
        estado: 'APROBADO',
        montoCentavos: 5000,
        moneda: 'PEN',
        proveedor: 'CULQI',
      });

      const result = await service.procesarPago(clienteId, clienteEmail, {
        reservaId,
        culqiToken: 'tkn_test_abono_parcial',
        medioPago: 'TARJETA',
      });

      expect(configServiceMock.calcularMontoAbono).toHaveBeenCalledWith(
        '100.00',
        expect.objectContaining({ porcentajeAbono: 50 }),
      );
      expect(result.montoAbono).toBe(50.0);
      expect(result.saldoPendiente).toBe(50.0);
    });
  });

  describe('RN-14: Política de reembolso y Webhooks de Culqi', () => {
    it('procesa webhook refund.creation.succeeded actualizando pago a REEMBOLSADO y reserva a CANCELADA', async () => {
      pagosRepoMock.buscarPorCulqiChargeId.mockResolvedValueOnce({
        id: 'pago-refund-1',
        reserva_id: 'reserva-ref-1',
        estado: 'APROBADO',
      });

      const result = await service.procesarWebhookCulqi({
        type: 'refund.creation.succeeded',
        data: {
          id: 'ref_culqi_999',
          charge_id: 'chr_test_previo',
        },
      });

      expect(result.status).toBe('REEMBOLSADO');
      expect(pagosRepoMock.marcarReembolsadoConReserva).toHaveBeenCalledWith(
        'pago-refund-1',
        'reserva-ref-1',
        'ref_culqi_999',
      );
    });
  });

  describe('RN-15: Pago rechazado y liberación de horario', () => {
    it('marca pago como RECHAZADO, lanza BadRequestException y no confirma la reserva', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: clienteId,
        precio_snapshot: '35.00',
        estado: 'PENDIENTE_PAGO',
      } as Selectable<ReservasTable>);

      pagosRepoMock.buscarPorReservaId.mockResolvedValueOnce(undefined);
      pagosRepoMock.crear.mockResolvedValueOnce({
        id: 'pago-nuevo-rechazo',
        reserva_id: reservaId,
        estado: 'PENDIENTE',
        monto_abono: '35.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
      } as Selectable<PagosTable>);

      paymentGatewayMock.crearCargo.mockRejectedValueOnce(
        new BadRequestException('Tarjeta bloqueada o sin fondos'),
      );

      await expect(
        service.procesarPago(clienteId, clienteEmail, {
          reservaId,
          culqiToken: 'tkn_test_rechazo',
          medioPago: 'TARJETA',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(pagosRepoMock.marcarRechazado).toHaveBeenCalledWith('pago-nuevo-rechazo');
      expect(reservasRepoMock.actualizarEstado).not.toHaveBeenCalled();
    });
  });

  describe('RN-16: Protección de datos sensibles de tarjeta', () => {
    it('nunca envía ni almacena datos de tarjeta completos; únicamente transmite el token temporal de Culqi', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: clienteId,
        precio_snapshot: '35.00',
        estado: 'PENDIENTE_PAGO',
      } as Selectable<ReservasTable>);

      pagosRepoMock.buscarPorReservaId.mockResolvedValueOnce(undefined);
      pagosRepoMock.crear.mockResolvedValueOnce({
        id: 'pago-token-1',
        reserva_id: reservaId,
        estado: 'PENDIENTE',
        monto_abono: '35.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
      } as Selectable<PagosTable>);

      paymentGatewayMock.crearCargo.mockResolvedValueOnce({
        id: 'chr_seguro_123',
        estado: 'APROBADO',
        montoCentavos: 3500,
        moneda: 'PEN',
        proveedor: 'CULQI',
      });

      await service.procesarPago(clienteId, clienteEmail, {
        reservaId,
        culqiToken: 'tkn_live_solo_token_sin_pan',
        medioPago: 'TARJETA',
      });

      expect(paymentGatewayMock.crearCargo).toHaveBeenCalledWith(
        expect.objectContaining({
          token: 'tkn_live_solo_token_sin_pan',
          montoCentavos: 3500,
        }),
      );
      // Validar que en BD no se pasan campos de tarjeta
      expect(pagosRepoMock.crear).toHaveBeenCalledWith(reservaId, 35, 0, 'TARJETA');
    });
  });

  describe('IDOR & Validación de Propiedad en PagosService', () => {
    it('lanza ForbiddenException si un cliente intenta pagar la reserva de otro usuario', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: reservaId,
        cliente_id: 'otro-cliente-id',
        precio_snapshot: '35.00',
        estado: 'PENDIENTE_PAGO',
      } as Selectable<ReservasTable>);

      await expect(
        service.procesarPago(clienteId, clienteEmail, {
          reservaId,
          culqiToken: 'tkn_test_idor',
          medioPago: 'TARJETA',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lanza NotFoundException si la reserva no existe', async () => {
      reservasRepoMock.buscarPorId.mockResolvedValueOnce(undefined);

      await expect(
        service.procesarPago(clienteId, clienteEmail, {
          reservaId: 'reserva-no-existe',
          culqiToken: 'tkn_test_404',
          medioPago: 'TARJETA',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Envío Seguro de Email de Confirmación (T-075)', () => {
    it('no propaga error hacia el cliente si el servicio de email falla', async () => {
      emailServiceMock.enviar.mockRejectedValueOnce(new Error('SMTP Offline'));

      await expect(
        service.enviarEmailConfirmacionSeguro(reservaId, clienteEmail),
      ).resolves.not.toThrow();
    });
  });
});
