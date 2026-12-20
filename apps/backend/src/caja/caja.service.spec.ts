import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CajaService } from './caja.service';
import type { CajaRepository } from './caja.repository';

describe('CajaService', () => {
  let service: CajaService;
  let mockRepo: {
    obtenerMovimientosRango: ReturnType<typeof vi.fn>;
    obtenerPendientesCobroRango: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockRepo = {
      obtenerMovimientosRango: vi.fn(),
      obtenerPendientesCobroRango: vi.fn(),
    };
    service = new CajaService(mockRepo as unknown as CajaRepository);
  });

  it('calcula correctamente ingresos por medio de pago, reembolsos, neto y saldos pendientes', async () => {
    mockRepo.obtenerMovimientosRango.mockResolvedValue([
      {
        id: 'm1',
        reservaId: 'r1',
        monto: '20.00',
        medioPago: 'YAPE',
        tipo: 'INGRESO',
        origen: 'WEB',
        nota: 'Pago web',
        createdAt: new Date('2026-12-20T15:00:00Z'),
        clienteNombre: 'Juan',
        servicioNombre: 'Combo Sodix',
        peluqueroNombre: 'Carlos',
      },
      {
        id: 'm2',
        reservaId: 'r1',
        monto: '35.00',
        medioPago: 'EFECTIVO',
        tipo: 'INGRESO',
        origen: 'LOCAL',
        nota: 'Cobro en local',
        createdAt: new Date('2026-12-20T18:00:00Z'),
        clienteNombre: 'Juan',
        servicioNombre: 'Combo Sodix',
        peluqueroNombre: 'Carlos',
      },
      {
        id: 'm3',
        reservaId: 'r2',
        monto: '15.00',
        medioPago: 'TARJETA',
        tipo: 'REEMBOLSO',
        origen: 'WEB',
        nota: 'Reembolso',
        createdAt: new Date('2026-12-20T19:00:00Z'),
        clienteNombre: 'Ana',
        servicioNombre: 'Corte',
        peluqueroNombre: 'Valeria',
      },
    ]);

    mockRepo.obtenerPendientesCobroRango.mockResolvedValue([
      {
        reservaId: 'r3',
        fechaHoraInicio: new Date('2026-12-20T21:00:00Z'),
        estadoReserva: 'CONFIRMADA',
        clienteNombre: 'Pedro',
        clienteTelefono: '999888777',
        servicioNombre: 'Corte Clásico',
        peluqueroNombre: 'Mateo',
        precioTotal: '35.00',
        montoAbonado: '0.00',
        saldoPendiente: '35.00',
      },
    ]);

    const res = await service.obtenerCajaDiaria('2026-12-20');

    expect(res.fecha).toBe('2026-12-20');
    expect(res.resumen.totalIngresos).toBe(55);
    expect(res.resumen.totalReembolsos).toBe(15);
    expect(res.resumen.netoCaja).toBe(40);
    expect(res.resumen.porMedioPago).toEqual({
      EFECTIVO: 35,
      YAPE: 20,
      TARJETA: 0,
    });
    expect(res.resumen.totalPorCobrarHoy).toBe(35);
    expect(res.movimientos).toHaveLength(3);
    expect(res.pendientesCobro).toHaveLength(1);
  });
});
