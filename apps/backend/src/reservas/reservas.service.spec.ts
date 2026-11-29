import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ReservasService } from './reservas.service';
import { ReservasRepository } from './reservas.repository';
import { DisponibilidadService } from '../horarios/disponibilidad.service';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import { PagosRepository } from '../payments/pagos.repository';
import { PAYMENT_GATEWAY } from '../payments/payment-gateway.interface';
import { EmailService } from '../email/email.service';

describe('T-088: ReservasService Unit Tests (Reglas RN-01 a RN-09 con Nest DI)', () => {
  let service: ReservasService;
  let repoMock: any;
  let disponibilidadMock: any;
  let configuracionServiceMock: any;
  let pagosRepoMock: any;
  let paymentGatewayMock: any;
  let emailServiceMock: any;

  const clienteId = 'cliente-uuid-1';
  const servicioId = 'servicio-uuid-1';
  const peluqueroId = 'peluquero-uuid-1';

  beforeEach(async () => {
    repoMock = {
      obtenerServicioActivo: vi.fn(),
      obtenerPeluqueroActivo: vi.fn(),
      obtenerVentanaReservaTemporalMinutos: vi.fn().mockResolvedValue(10),
      buscarConflictosPendientes: vi.fn().mockResolvedValue([]),
      actualizarEstado: vi.fn().mockResolvedValue(undefined),
      insertar: vi.fn(),
      buscarPorId: vi.fn(),
      obtenerDetallePorId: vi.fn(),
      listarProximasPorCliente: vi.fn().mockResolvedValue([]),
      listarHistorialPorCliente: vi.fn().mockResolvedValue([]),
    };

    disponibilidadMock = {
      obtenerDisponibilidad: vi.fn(),
    };

    configuracionServiceMock = {
      obtenerConfiguracionAdmin: vi.fn().mockResolvedValue({
        anticipacionMinimaHoras: 1,
        horizonteMaximoDias: 60,
        limiteCancelacionHoras: 2,
        accionCancelacionTardia: 'BLOQUEAR',
        tipoPenalizacionCancelacion: 'PORCENTAJE',
        porcentajePenalizacionCancelacion: 50,
        montoFijoPenalizacionCancelacion: 15,
      }),
      calcularDesgloseCancelacion: vi.fn().mockReturnValue({
        esCancelacionTardia: false,
        accion: 'BLOQUEAR',
        montoAbonoOriginal: 45,
        montoRetenido: 0,
        montoReembolsado: 45,
        mensaje: 'Reembolso total aplicado.',
      }),
    };

    pagosRepoMock = {
      buscarPorReservaId: vi.fn(),
      marcarReembolsadoConReserva: vi.fn().mockResolvedValue(undefined),
    };

    paymentGatewayMock = {
      crearReembolso: vi.fn().mockResolvedValue({
        id: 'ref_123',
        estado: 'REEMBOLSADO',
        tipo: 'DEVOLUCION',
        montoCentavos: 4500,
      }),
      crearCargo: vi.fn(),
    };

    emailServiceMock = {
      enviar: vi.fn().mockResolvedValue({ success: true, messageId: '<msg-cancel-123>' }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        ReservasService,
        { provide: ReservasRepository, useValue: repoMock },
        { provide: DisponibilidadService, useValue: disponibilidadMock },
        { provide: ConfiguracionService, useValue: configuracionServiceMock },
        { provide: PagosRepository, useValue: pagosRepoMock },
        { provide: PAYMENT_GATEWAY, useValue: paymentGatewayMock },
        { provide: EmailService, useValue: emailServiceMock },
      ],
    }).compile();

    service = moduleRef.get<ReservasService>(ReservasService);
  });

  describe('RN-01: Bloque de tiempo y anti-solapamiento por peluquero', () => {
    it('debe calcular fechaHoraFin exactamente según la duración del servicio', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        nombre: 'Corte Clásico',
        duracion_minutos: 45,
        precio: '50.00',
        activo: true,
      });
      repoMock.obtenerPeluqueroActivo.mockResolvedValue({
        id: peluqueroId,
        nombre: 'Carlos',
        activo: true,
      });

      const inicioIso = '2026-11-01T10:00:00.000Z';
      const finEsperado = new Date(new Date(inicioIso).getTime() + 45 * 60 * 1000);

      repoMock.insertar.mockResolvedValue({
        id: 'res-new-1',
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: new Date(inicioIso),
        fecha_hora_fin: finEsperado,
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 45,
        estado: 'PENDIENTE_PAGO',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const res = await service.crear(clienteId, {
        servicioId,
        peluqueroId,
        fechaHoraInicio: inicioIso,
      });

      expect(res.fechaHoraInicio).toBe(inicioIso);
      expect(res.fechaHoraFin).toBe(finEsperado.toISOString());
      expect(res.duracionSnapshotMinutos).toBe(45);
    });

    it('debe lanzar ConflictException si el peluquero ya tiene una cita solapada (DB exclusion constraint)', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        nombre: 'Corte Clásico',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      });
      repoMock.obtenerPeluqueroActivo.mockResolvedValue({
        id: peluqueroId,
        nombre: 'Carlos',
        activo: true,
      });

      // Simular violación de exclusión de Postgres 23P01 (conflicto por solapamiento de barbero)
      const exclusionErr: any = new Error('exclusion_violation: no_solapamiento_peluquero');
      exclusionErr.code = '23P01';
      exclusionErr.constraint = 'no_solapamiento_peluquero';
      repoMock.insertar.mockRejectedValue(exclusionErr);
      repoMock.buscarConflictosPendientes.mockResolvedValue([]); // Ninguna vencida

      await expect(
        service.crear(clienteId, {
          servicioId,
          peluqueroId,
          fechaHoraInicio: '2026-11-01T10:00:00.000Z',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('RN-02: Disponibilidad laboral del peluquero ("cualquiera disponible")', () => {
    it('debe rechazar con ConflictException si en modo cualquiera disponible no hay barberos libres', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        nombre: 'Corte',
        duracion_minutos: 30,
        precio: '35.00',
        activo: true,
      });

      disponibilidadMock.obtenerDisponibilidad.mockResolvedValue([
        { horaInicio: '10:00', peluquerosDisponibles: [] },
      ]);

      await expect(
        service.crear(clienteId, {
          servicioId,
          fechaHoraInicio: '2026-11-01T10:00:00.000Z',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('debe auto-asignar al primer barbero libre cuando se elige modo cualquiera disponible', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        nombre: 'Corte',
        duracion_minutos: 30,
        precio: '35.00',
        activo: true,
      });

      const inicioFecha = new Date('2026-11-01T10:00:00.000Z');
      const horaStr = `${String(inicioFecha.getHours()).padStart(2, '0')}:${String(
        inicioFecha.getMinutes(),
      ).padStart(2, '0')}`;

      disponibilidadMock.obtenerDisponibilidad.mockResolvedValue([
        { horaInicio: horaStr, peluquerosDisponibles: ['peluquero-auto-1'] },
      ]);

      repoMock.insertar.mockImplementation(async (datos: any) => ({
        id: 'res-auto-1',
        ...datos,
        created_at: new Date(),
        updated_at: new Date(),
      }));

      const res = await service.crear(clienteId, {
        servicioId,
        fechaHoraInicio: inicioFecha.toISOString(),
      });

      expect(res.peluqueroId).toBe('peluquero-auto-1');
      expect(repoMock.insertar).toHaveBeenCalledWith(
        expect.objectContaining({ peluquero_id: 'peluquero-auto-1' }),
      );
    });
  });

  describe('RN-03: No reservar con fecha u hora inválida', () => {
    it('debe lanzar BadRequestException si la fecha/hora es un string malformado', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        duracion_minutos: 30,
        precio: '30.00',
        activo: true,
      });

      await expect(
        service.crear(clienteId, {
          servicioId,
          fechaHoraInicio: 'fecha-no-valida',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('RN-05: Límite de horas para cancelación y reprogramación por el cliente', () => {
    it('permite cancelar dentro de plazo (más de limiteCancelacionHoras)', async () => {
      const fechaFutura = new Date(Date.now() + 24 * 60 * 60 * 1000); // Mañana
      repoMock.buscarPorId.mockResolvedValue({
        id: 'res-1',
        cliente_id: clienteId,
        estado: 'CONFIRMADA',
        fecha_hora_inicio: fechaFutura,
        precio_snapshot: '40.00',
      });
      repoMock.obtenerDetallePorId.mockResolvedValue({
        id: 'res-1',
        clienteNombre: 'Cliente Prueba',
        clienteEmail: 'cliente@sodix.com',
        servicioNombre: 'Corte',
        servicioDuracionMinutos: 30,
        peluqueroNombre: 'Carlos Barber',
        fechaHoraInicio: fechaFutura,
        fechaHoraFin: new Date(fechaFutura.getTime() + 30 * 60 * 1000),
        precioSnapshot: '40.00',
        pagoMontoAbono: '40.00',
        pagoMontoReembolsado: '40.00',
        pagoMontoRetenido: '0.00',
      });

      const res = await service.cancelar('res-1', clienteId);

      expect(res.estado).toBe('CANCELADA');
      expect(repoMock.actualizarEstado).toHaveBeenCalledWith('res-1', 'CANCELADA');
    });

    it('bloquea cancelación fuera de plazo cuando la política es BLOQUEAR', async () => {
      const fechaMuyProxima = new Date(Date.now() + 30 * 60 * 1000); // 30 minutos (menos de 2h)
      repoMock.buscarPorId.mockResolvedValue({
        id: 'res-1',
        cliente_id: clienteId,
        estado: 'CONFIRMADA',
        fecha_hora_inicio: fechaMuyProxima,
      });

      await expect(service.cancelar('res-1', clienteId)).rejects.toThrow(BadRequestException);
    });
  });

  describe('RN-06: Anti-solapamiento de reservas para el mismo cliente', () => {
    it('debe rechazar con ConflictException si el mismo cliente ya tiene una reserva en ese horario', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        duracion_minutos: 30,
        precio: '35.00',
        activo: true,
      });
      repoMock.obtenerPeluqueroActivo.mockResolvedValue({
        id: peluqueroId,
        activo: true,
      });

      // Simular fallo de exclusión provocado por el cliente (23P01)
      const exclusionErrCliente: any = new Error('exclusion_violation: no_solapamiento_cliente');
      exclusionErrCliente.code = '23P01';
      exclusionErrCliente.constraint = 'no_solapamiento_cliente';
      repoMock.insertar.mockRejectedValue(exclusionErrCliente);
      repoMock.buscarConflictosPendientes.mockResolvedValue([]);

      await expect(
        service.crear(clienteId, {
          servicioId,
          peluqueroId,
          fechaHoraInicio: '2026-11-01T15:00:00.000Z',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('RN-07: Flujo de estados e inmutabilidad de citas completadas', () => {
    it('debe rechazar con BadRequestException intento de cancelar una reserva ya COMPLETADA', async () => {
      repoMock.buscarPorId.mockResolvedValue({
        id: 'res-comp-1',
        cliente_id: clienteId,
        estado: 'COMPLETADA',
        fecha_hora_inicio: new Date('2026-09-01T10:00:00.000Z'),
      });

      await expect(service.cancelar('res-comp-1', clienteId)).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar con BadRequestException intento de reprogramar una reserva ya CANCELADA', async () => {
      repoMock.buscarPorId.mockResolvedValue({
        id: 'res-canc-1',
        cliente_id: clienteId,
        estado: 'CANCELADA',
        fecha_hora_inicio: new Date('2026-11-01T10:00:00.000Z'),
      });

      await expect(
        service.reprogramar('res-canc-1', clienteId, {
          fechaHoraInicio: '2026-11-02T10:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('RN-08: Desactivación de servicio o barbero', () => {
    it('debe lanzar NotFoundException si el servicio está inactivo (activo: false)', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue(undefined);

      await expect(
        service.crear(clienteId, {
          servicioId,
          fechaHoraInicio: '2026-11-01T10:00:00.000Z',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe lanzar NotFoundException si el barbero específico está inactivo', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        activo: true,
        duracion_minutos: 30,
        precio: '40.00',
      });
      repoMock.obtenerPeluqueroActivo.mockResolvedValue(undefined);

      await expect(
        service.crear(clienteId, {
          servicioId,
          peluqueroId,
          fechaHoraInicio: '2026-11-01T10:00:00.000Z',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('RN-09: Snapshot inmutable de precio y duración al crear la reserva', () => {
    it('debe guardar en la reserva el snapshot del precio y duración vigentes del servicio', async () => {
      repoMock.obtenerServicioActivo.mockResolvedValue({
        id: servicioId,
        nombre: 'Corte Especial',
        duracion_minutos: 50,
        precio: '65.00',
        activo: true,
      });
      repoMock.obtenerPeluqueroActivo.mockResolvedValue({
        id: peluqueroId,
        activo: true,
      });

      repoMock.insertar.mockImplementation(async (datos: any) => ({
        id: 'res-snap-1',
        ...datos,
        created_at: new Date(),
        updated_at: new Date(),
      }));

      const res = await service.crear(clienteId, {
        servicioId,
        peluqueroId,
        fechaHoraInicio: '2026-11-01T16:00:00.000Z',
      });

      expect(res.precioSnapshot).toBe('65.00');
      expect(res.duracionSnapshotMinutos).toBe(50);
      expect(repoMock.insertar).toHaveBeenCalledWith(
        expect.objectContaining({
          precio_snapshot: '65.00',
          duracion_snapshot_minutos: 50,
        }),
      );
    });
  });

  describe('Protección Anti-IDOR en ReservasService', () => {
    it('debe lanzar ForbiddenException si un cliente intenta cancelar la reserva de otro', async () => {
      repoMock.buscarPorId.mockResolvedValue({
        id: 'res-idor-1',
        cliente_id: 'otro-cliente-id',
        estado: 'CONFIRMADA',
        fecha_hora_inicio: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      await expect(service.cancelar('res-idor-1', clienteId)).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar ForbiddenException si un cliente intenta reprogramar la reserva de otro', async () => {
      repoMock.buscarPorId.mockResolvedValue({
        id: 'res-idor-2',
        cliente_id: 'otro-cliente-id',
        estado: 'CONFIRMADA',
        fecha_hora_inicio: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      await expect(
        service.reprogramar('res-idor-2', clienteId, {
          fechaHoraInicio: '2026-11-02T10:00:00.000Z',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
