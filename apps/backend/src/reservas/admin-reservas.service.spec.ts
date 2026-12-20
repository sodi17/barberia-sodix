import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AdminReservasService } from './admin-reservas.service';
import type { AdminReservasRepository } from './admin-reservas.repository';

describe('AdminReservasService (T-065 / F-34)', () => {
  let service: AdminReservasService;
  let mockRepo: Partial<AdminReservasRepository>;

  const mockFilas = [
    {
      id: 'res-1111-2222-3333-4444',
      clienteId: 'cli-1',
      clienteNombre: 'Juan Perez',
      clienteEmail: 'juan@example.com',
      clienteTelefono: '999888777',
      peluqueroId: 'emp-1',
      peluqueroNombre: 'Carlos Estilista',
      peluqueroEmail: 'carlos@sodix.pe',
      servicioId: 'srv-1',
      servicioNombre: 'Corte Clásico',
      fechaHoraInicio: new Date('2026-09-14T15:00:00Z'), // 10:00 UTC-5
      fechaHoraFin: new Date('2026-09-14T16:00:00Z'), // 11:00 UTC-5
      precioSnapshot: '50.00',
      duracionSnapshotMinutos: 60,
      estado: 'CONFIRMADA',
      createdAt: new Date('2026-09-10T12:00:00Z'),
      pagoId: 'pag-1',
      pagoMontoAbono: '25.00',
      pagoSaldoPendiente: '25.00',
      pagoMedioPago: 'CULQI_CARD',
      pagoEstado: 'COMPLETADO',
    },
    {
      id: 'res-5555-6666-7777-8888',
      clienteId: 'cli-2',
      clienteNombre: 'Pedro Gomez',
      clienteEmail: 'pedro@example.com',
      clienteTelefono: null,
      peluqueroId: 'emp-2',
      peluqueroNombre: 'Diego Barber',
      peluqueroEmail: 'diego@sodix.pe',
      servicioId: 'srv-2',
      servicioNombre: 'Barba Express',
      fechaHoraInicio: new Date('2026-09-14T16:30:00Z'), // 11:30 UTC-5
      fechaHoraFin: new Date('2026-09-14T17:30:00Z'), // 12:30 UTC-5
      precioSnapshot: '35.00',
      duracionSnapshotMinutos: 60,
      estado: 'PENDIENTE_PAGO',
      createdAt: new Date('2026-09-11T12:00:00Z'),
      pagoId: null,
      pagoMontoAbono: null,
      pagoSaldoPendiente: null,
      pagoMedioPago: null,
      pagoEstado: null,
    },
  ];

  beforeEach(() => {
    mockRepo = {
      listarReservas: vi.fn().mockResolvedValue(mockFilas),
      contarReservas: vi.fn().mockResolvedValue(2),
      obtenerResumen: vi.fn().mockResolvedValue([
        { estado: 'CONFIRMADA', precioSnapshot: '50.00' },
        { estado: 'PENDIENTE_PAGO', precioSnapshot: '35.00' },
      ]),
    };

    const mockReservasService = {
      enviarEmailCancelacionSeguro: vi.fn().mockResolvedValue(undefined),
    };

    service = new AdminReservasService(
      mockRepo as AdminReservasRepository,
      mockReservasService as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  it('debe listar reservas, formatear DTOs y calcular resumen métrico', async () => {
    const res = await service.listarReservas({
      pagina: 1,
      limite: 10,
    });

    expect(mockRepo.listarReservas).toHaveBeenCalledWith(
      expect.objectContaining({
        limite: 10,
        offset: 0,
      }),
    );

    expect(res.total).toBe(2);
    expect(res.pagina).toBe(1);
    expect(res.limite).toBe(10);
    expect(res.totalPaginas).toBe(1);
    expect(res.reservas).toHaveLength(2);

    // Formato de primera reserva
    const r1 = res.reservas[0];
    expect(r1.codigo).toBe('RES-RES-1111');
    expect(r1.fechaStr).toBe('2026-09-14');
    expect(r1.horaInicioStr).toBe('10:00');
    expect(r1.horaFinStr).toBe('11:00');
    expect(r1.clienteNombre).toBe('Juan Perez');
    expect(r1.pago?.medioPago).toBe('CULQI_CARD');

    // Resumen
    expect(res.resumen.total).toBe(2);
    expect(res.resumen.confirmadas).toBe(1);
    expect(res.resumen.pendientes).toBe(1);
    expect(res.resumen.montoTotal).toBe(85.0);
  });

  it('debe enviar filtros de búsqueda, estado y fechas al repositorio', async () => {
    await service.listarReservas({
      busqueda: 'Juan',
      estado: 'CONFIRMADA',
      peluqueroId: 'emp-1',
      fechaInicio: '2026-09-01',
      fechaFin: '2026-09-30',
      pagina: 2,
      limite: 20,
    });

    expect(mockRepo.listarReservas).toHaveBeenCalledWith(
      expect.objectContaining({
        busqueda: 'Juan',
        estado: 'CONFIRMADA',
        peluqueroId: 'emp-1',
        inicioIntervalo: new Date('2026-09-01T00:00:00-05:00'),
        finIntervalo: new Date('2026-09-30T23:59:59.999-05:00'),
        offset: 20,
        limite: 20,
      }),
    );
  });

  describe('crearReservaManual (T-066 / F-35 / F-42 / RN-17)', () => {
    let mockReservasService: any;
    let mockReservasRepo: any;
    let mockUsuariosRepo: any;
    let mockPasswordService: any;
    let mockConfigRepo: any;
    let mockPagosRepo: any;

    beforeEach(() => {
      mockReservasService = {
        crear: vi.fn().mockResolvedValue({
          id: 'res-new-123',
          clienteId: 'cli-1',
          peluqueroId: 'pel-1',
          servicioId: 'srv-1',
          fechaHoraInicio: '2026-09-20T10:00:00.000Z',
          fechaHoraFin: '2026-09-20T11:00:00.000Z',
          precioSnapshot: '60.00',
          duracionSnapshotMinutos: 60,
          estado: 'PENDIENTE_PAGO',
        }),
      };
      mockReservasRepo = {
        actualizarEstado: vi.fn().mockResolvedValue(undefined),
      };
      mockUsuariosRepo = {
        buscarPorId: vi.fn().mockResolvedValue({ id: 'cli-1', nombre: 'Juan' }),
        buscarPorEmail: vi.fn().mockResolvedValue(undefined),
        crear: vi.fn().mockResolvedValue({ id: 'cli-new-999', nombre: 'Carlos Nuevo' }),
      };
      mockPasswordService = {
        hashPassword: vi.fn().mockResolvedValue('hashed-pass'),
      };
      mockConfigRepo = {
        obtenerValor: vi.fn().mockResolvedValue('true'),
      };
      mockPagosRepo = {
        crear: vi.fn().mockResolvedValue({ id: 'pag-999' }),
        marcarAprobado: vi.fn().mockResolvedValue({ id: 'pag-999', estado: 'APROBADO' }),
        marcarAprobadoConReserva: vi.fn().mockResolvedValue(undefined),
      };

      service = new AdminReservasService(
        mockRepo as any,
        mockReservasService,
        mockReservasRepo,
        mockUsuariosRepo,
        mockPasswordService,
        mockConfigRepo,
        mockPagosRepo,
        {} as any,
      );
    });

    it('debe crear reserva manual y confirmarla directamente si pagoEnLocal=true y config=true', async () => {
      const res = await service.crearReservaManual({
        clienteId: 'cli-1',
        servicioId: 'srv-1',
        peluqueroId: 'pel-1',
        fechaHoraInicio: '2026-09-20T10:00:00.000Z',
        pagoEnLocal: true,
        medioPago: 'EFECTIVO',
      });

      expect(mockReservasService.crear).toHaveBeenCalledWith('cli-1', {
        servicioId: 'srv-1',
        peluqueroId: 'pel-1',
        fechaHoraInicio: '2026-09-20T10:00:00.000Z',
      });
      expect(mockPagosRepo.crear).toHaveBeenCalledWith('res-new-123', '60.00', '0.00', 'EFECTIVO');
      expect(mockPagosRepo.marcarAprobadoConReserva).toHaveBeenCalledWith('pag-999', 'res-new-123', 'MANUAL_LOCAL');
      expect(res.estado).toBe('CONFIRMADA');
      expect((res as any).pago?.medioPago).toBe('EFECTIVO');
    });

    it('debe crear reserva manual CONFIRMADA con pago PENDIENTE si cobrarAlCrear=false', async () => {
      const res = await service.crearReservaManual({
        clienteId: 'cli-1',
        servicioId: 'srv-1',
        peluqueroId: 'pel-1',
        fechaHoraInicio: '2026-09-20T10:00:00.000Z',
        pagoEnLocal: true,
        cobrarAlCrear: false,
        medioPago: 'EFECTIVO',
      });

      expect(mockReservasRepo.actualizarEstado).toHaveBeenCalledWith('res-new-123', 'CONFIRMADA');
      expect(mockPagosRepo.crear).toHaveBeenCalledWith('res-new-123', '0.00', '60.00', 'EFECTIVO');
      expect(res.estado).toBe('CONFIRMADA');
      expect((res as any).pago?.estado).toBe('PENDIENTE');
      expect((res as any).pago?.saldoPendiente).toBe('60.00');
    });

    it('debe crear nuevo cliente si se pasa nuevoCliente y registrar la reserva', async () => {
      const res = await service.crearReservaManual({
        nuevoCliente: {
          nombre: 'Carlos Nuevo',
          email: 'carlos.nuevo@example.com',
          telefono: '987654321',
        },
        servicioId: 'srv-1',
        fechaHoraInicio: '2026-09-20T10:00:00.000Z',
        pagoEnLocal: true,
      });

      expect(mockUsuariosRepo.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Carlos Nuevo',
          email: 'carlos.nuevo@example.com',
          telefono: '987654321',
          rol: 'CLIENTE',
        }),
      );
      expect(mockReservasService.crear).toHaveBeenCalledWith('cli-new-999', expect.anything());
      expect(res.estado).toBe('CONFIRMADA');
    });

    it('debe rechazar con 400 si pagoEnLocal=true pero la configuración está desactivada (false)', async () => {
      mockConfigRepo.obtenerValor.mockResolvedValue('false');

      await expect(
        service.crearReservaManual({
          clienteId: 'cli-1',
          servicioId: 'srv-1',
          fechaHoraInicio: '2026-09-20T10:00:00.000Z',
          pagoEnLocal: true,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockReservasService.crear).not.toHaveBeenCalled();
    });

    it('debe dejar la reserva en PENDIENTE_PAGO si pagoEnLocal=false', async () => {
      const res = await service.crearReservaManual({
        clienteId: 'cli-1',
        servicioId: 'srv-1',
        fechaHoraInicio: '2026-09-20T10:00:00.000Z',
        pagoEnLocal: false,
      });

      expect(mockReservasService.crear).toHaveBeenCalled();
      expect(mockReservasRepo.actualizarEstado).not.toHaveBeenCalled();
      expect(mockPagosRepo.crear).not.toHaveBeenCalled();
      expect(res.estado).toBe('PENDIENTE_PAGO');
    });
  });

  describe('reasignarPeluquero (T-067 / F-34)', () => {
    let mockReservasService: any;
    let mockReservasRepo: any;
    let mockUsuariosRepo: any;
    let mockPasswordService: any;
    let mockConfigRepo: any;
    let mockPagosRepo: any;

    const mockReservaBase = {
      id: 'res-uuid-111',
      clienteId: 'cli-1',
      clienteNombre: 'Juan Cliente',
      clienteEmail: 'juan@sodix.pe',
      clienteTelefono: null,
      peluqueroId: 'pel-1',
      peluqueroNombre: 'Peluquero Alfa',
      peluqueroEmail: 'alfa@sodix.pe',
      servicioId: 'srv-1',
      servicioNombre: 'Corte',
      fechaHoraInicio: new Date('2026-10-10T15:00:00Z'),
      fechaHoraFin: new Date('2026-10-10T16:00:00Z'),
      precioSnapshot: '50.00',
      duracionSnapshotMinutos: 60,
      estado: 'CONFIRMADA',
      createdAt: new Date('2026-10-01T12:00:00Z'),
      pagoId: null,
      pagoMontoAbono: null,
      pagoSaldoPendiente: null,
      pagoMedioPago: null,
      pagoEstado: null,
    };

    beforeEach(() => {
      mockRepo = {
        obtenerDetalleReserva: vi.fn().mockResolvedValue(mockReservaBase),
        reasignarPeluquero: vi.fn().mockResolvedValue(undefined),
      };
      mockReservasService = {};
      mockReservasRepo = {};
      mockUsuariosRepo = {
        buscarPorId: vi.fn().mockImplementation((id: string) => {
          if (id === 'pel-2') {
            return Promise.resolve({
              id: 'pel-2',
              nombre: 'Peluquero Beta',
              rol: 'PELUQUERO',
              activo: true,
            });
          }
          if (id === 'pel-1') {
            return Promise.resolve({
              id: 'pel-1',
              nombre: 'Peluquero Alfa',
              rol: 'PELUQUERO',
              activo: true,
            });
          }
          return Promise.resolve(undefined);
        }),
      };
      mockPasswordService = {};
      mockConfigRepo = {};
      mockPagosRepo = {};

      service = new AdminReservasService(
        mockRepo as any,
        mockReservasService,
        mockReservasRepo,
        mockUsuariosRepo,
        mockPasswordService,
        mockConfigRepo,
        mockPagosRepo,
        {} as any,
      );
    });

    it('debe reasignar exitosamente a un peluquero libre', async () => {
      mockRepo.obtenerDetalleReserva = vi
        .fn()
        .mockResolvedValueOnce(mockReservaBase)
        .mockResolvedValueOnce({
          ...mockReservaBase,
          peluqueroId: 'pel-2',
          peluqueroNombre: 'Peluquero Beta',
        });

      const res = await service.reasignarPeluquero('res-uuid-111', {
        peluqueroId: 'pel-2',
      });

      expect(mockRepo.reasignarPeluquero).toHaveBeenCalledWith('res-uuid-111', 'pel-2');
      expect(res.peluqueroId).toBe('pel-2');
      expect(res.peluqueroNombre).toBe('Peluquero Beta');
    });

    it('debe capturar error 23P01 (EXCLUDE CONSTRAINT) y lanzar ConflictException con mensaje claro', async () => {
      const errExclusion: any = new Error('exclusion violation');
      errExclusion.code = '23P01';
      errExclusion.constraint = 'no_solapamiento_peluquero';

      mockRepo.reasignarPeluquero = vi.fn().mockRejectedValue(errExclusion);

      await expect(
        service.reasignarPeluquero('res-uuid-111', { peluqueroId: 'pel-2' }),
      ).rejects.toThrow(ConflictException);
    });

    it('debe rechazar con 404 si la reserva no existe', async () => {
      mockRepo.obtenerDetalleReserva = vi.fn().mockResolvedValue(undefined);

      await expect(
        service.reasignarPeluquero('res-inexistente', { peluqueroId: 'pel-2' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe rechazar con 400 si la reserva ya está COMPLETADA o CANCELADA', async () => {
      mockRepo.obtenerDetalleReserva = vi.fn().mockResolvedValue({
        ...mockReservaBase,
        estado: 'COMPLETADA',
      });

      await expect(
        service.reasignarPeluquero('res-uuid-111', { peluqueroId: 'pel-2' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar con 404 si el nuevo peluquero no existe o no tiene rol PELUQUERO', async () => {
      mockUsuariosRepo.buscarPorId = vi.fn().mockResolvedValue(undefined);

      await expect(
        service.reasignarPeluquero('res-uuid-111', { peluqueroId: 'pel-inexistente' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe retornar la reserva sin reasignar si ya tiene asignado a ese mismo peluquero', async () => {
      const res = await service.reasignarPeluquero('res-uuid-111', {
        peluqueroId: 'pel-1',
      });

      expect(mockRepo.reasignarPeluquero).not.toHaveBeenCalled();
      expect(res.peluqueroId).toBe('pel-1');
    });
  });

  describe('cancelarReservaAdmin (T-068 / F-34)', () => {
    let mockReservasRepo: any;

    beforeEach(() => {
      mockReservasRepo = {
        buscarPorId: vi.fn().mockResolvedValue({
          id: 'res-can-1',
          estado: 'CONFIRMADA',
        }),
        actualizarEstado: vi.fn().mockResolvedValue(undefined),
      };

      const mockReservasService = {
        enviarEmailCancelacionSeguro: vi.fn().mockResolvedValue(undefined),
      };

      service = new AdminReservasService(
        mockRepo as any,
        mockReservasService as any,
        mockReservasRepo,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );
    });

    it('debe cancelar una reserva confirmada exitosamente sin límites de tiempo', async () => {
      const res = await service.cancelarReservaAdmin('res-can-1');

      expect(mockReservasRepo.actualizarEstado).toHaveBeenCalledWith('res-can-1', 'CANCELADA');
      expect(res.estado).toBe('CANCELADA');
    });

    it('debe retornar mensaje idempotente si ya está cancelada', async () => {
      mockReservasRepo.buscarPorId.mockResolvedValue({
        id: 'res-can-1',
        estado: 'CANCELADA',
      });

      const res = await service.cancelarReservaAdmin('res-can-1');

      expect(mockReservasRepo.actualizarEstado).not.toHaveBeenCalled();
      expect(res.mensaje).toContain('ya se encuentra cancelada');
    });

    it('debe rechazar con 404 si la reserva no existe', async () => {
      mockReservasRepo.buscarPorId.mockResolvedValue(undefined);

      await expect(service.cancelarReservaAdmin('res-inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe rechazar con 400 si la reserva está COMPLETADA o NO_SHOW', async () => {
      mockReservasRepo.buscarPorId.mockResolvedValue({
        id: 'res-can-1',
        estado: 'COMPLETADA',
      });

      await expect(service.cancelarReservaAdmin('res-can-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('reembolsarReservaAdmin (T-068 / F-40 / RN-14)', () => {
    let mockReservasRepo: any;
    let mockPagosRepo: any;
    let mockPaymentGateway: any;

    beforeEach(() => {
      mockReservasRepo = {
        buscarPorId: vi.fn().mockResolvedValue({
          id: 'res-ref-1',
          estado: 'CANCELADA',
        }),
        actualizarEstado: vi.fn().mockResolvedValue(undefined),
      };
      mockPagosRepo = {
        buscarPorReservaId: vi.fn().mockResolvedValue({
          id: 'pag-ref-1',
          reserva_id: 'res-ref-1',
          monto_abono: '50.00',
          estado: 'APROBADO',
          culqi_charge_id: 'chr_test_123',
        }),
        marcarReembolsadoConReserva: vi.fn().mockResolvedValue(undefined),
      };
      mockPaymentGateway = {
        crearReembolso: vi.fn().mockResolvedValue({
          id: 'ref_test_999',
          estado: 'ANULADO',
          tipo: 'ANULACION',
        }),
      };

      const mockReservasService = {
        enviarEmailCancelacionSeguro: vi.fn().mockResolvedValue(undefined),
      };

      service = new AdminReservasService(
        mockRepo as any,
        mockReservasService as any,
        mockReservasRepo,
        {} as any,
        {} as any,
        {} as any,
        mockPagosRepo,
        mockPaymentGateway,
      );
    });

    it('debe procesar reembolso vía Culqi para reservas con cargo online', async () => {
      const res = await service.reembolsarReservaAdmin('res-ref-1', {
        motivo: 'Excepción autorizada',
      });

      expect(mockPaymentGateway.crearReembolso).toHaveBeenCalledWith({
        cargoId: 'chr_test_123',
        montoCentavos: 5000,
        motivo: 'Excepción autorizada',
      });
      expect(mockPagosRepo.marcarReembolsadoConReserva).toHaveBeenCalledWith(
        'pag-ref-1',
        'res-ref-1',
        'ref_test_999',
        'ANULADO',
      );
      expect(res.estado).toBe('CANCELADA');
      expect(res.reembolso?.culqiRefundId).toBe('ref_test_999');
    });

    it('debe procesar reembolso local si no tiene cargo de Culqi (ej. efectivo)', async () => {
      mockPagosRepo.buscarPorReservaId.mockResolvedValue({
        id: 'pag-ref-local',
        reserva_id: 'res-ref-1',
        monto_abono: '40.00',
        estado: 'APROBADO',
        culqi_charge_id: null,
      });

      const res = await service.reembolsarReservaAdmin('res-ref-1');

      expect(mockPaymentGateway.crearReembolso).not.toHaveBeenCalled();
      expect(mockPagosRepo.marcarReembolsadoConReserva).toHaveBeenCalledWith(
        'pag-ref-local',
        'res-ref-1',
        'reembolso_local_admin',
        'REEMBOLSADO',
      );
      expect(res.estado).toBe('CANCELADA');
    });

    it('debe responder idempotente si el pago ya fue reembolsado previamente', async () => {
      mockPagosRepo.buscarPorReservaId.mockResolvedValue({
        id: 'pag-ref-1',
        reserva_id: 'res-ref-1',
        monto_abono: '50.00',
        estado: 'REEMBOLSADO',
        culqi_refund_id: 'ref_previo_123',
      });

      const res = await service.reembolsarReservaAdmin('res-ref-1');

      expect(mockPaymentGateway.crearReembolso).not.toHaveBeenCalled();
      expect(res.mensaje).toContain('ya se encuentra reembolsado');
    });

    it('debe rechazar con 400 si el pago no está aprobado (ej. pendiente)', async () => {
      mockPagosRepo.buscarPorReservaId.mockResolvedValue({
        id: 'pag-ref-1',
        reserva_id: 'res-ref-1',
        monto_abono: '50.00',
        estado: 'PENDIENTE',
      });

      await expect(service.reembolsarReservaAdmin('res-ref-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});



