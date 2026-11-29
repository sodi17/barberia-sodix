import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ReservasController } from './reservas.controller';
import { ReservasService } from './reservas.service';

describe('ReservasController Unit Tests (T-036)', () => {
  let controller: ReservasController;
  let serviceMock: any;

  beforeEach(() => {
    serviceMock = {
      crear: vi.fn(),
    };
    controller = new ReservasController(serviceMock as ReservasService);
  });

  it('delegates to reservasService.crear passing authenticated clienteId and dto', async () => {
    const clienteId = 'cliente-uuid-1';
    const dto = {
      servicioId: 'servicio-uuid-1',
      peluqueroId: 'peluquero-uuid-1',
      fechaHoraInicio: '2026-09-07T09:00:00.000Z',
    };

    const respuestaMock = {
      id: 'reserva-uuid-1',
      clienteId,
      peluqueroId: 'peluquero-uuid-1',
      servicioId: 'servicio-uuid-1',
      fechaHoraInicio: '2026-09-07T09:00:00.000Z',
      fechaHoraFin: '2026-09-07T09:30:00.000Z',
      precioSnapshot: '45.00',
      duracionSnapshotMinutos: 30,
      estado: 'PENDIENTE_PAGO',
      expiraEn: '2026-08-30T20:30:00.000Z',
      createdAt: '2026-08-30T20:20:00.000Z',
      updatedAt: '2026-08-30T20:20:00.000Z',
    };

    serviceMock.crear.mockResolvedValue(respuestaMock);

    const result = await controller.crear(clienteId, dto);

    expect(serviceMock.crear).toHaveBeenCalledWith(clienteId, dto);
    expect(result).toEqual(respuestaMock);
  });
});
