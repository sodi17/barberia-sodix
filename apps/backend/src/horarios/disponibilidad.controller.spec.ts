import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DisponibilidadController } from './disponibilidad.controller';
import { DisponibilidadService } from './disponibilidad.service';

describe('DisponibilidadController Unit Tests', () => {
  let controller: DisponibilidadController;
  let serviceMock: any;

  beforeEach(() => {
    serviceMock = {
      obtenerDisponibilidad: vi.fn(),
    };
    controller = new DisponibilidadController(serviceMock as DisponibilidadService);
  });

  it('should call disponibilidadService.obtenerDisponibilidad and return shaped response with peluqueroId', async () => {
    const bloquesMock = [
      {
        horaInicio: '09:00',
        horaFin: '09:30',
        peluquerosDisponibles: ['pel-1'],
      },
      {
        horaInicio: '09:15',
        horaFin: '09:45',
        peluquerosDisponibles: ['pel-1'],
      },
    ];

    serviceMock.obtenerDisponibilidad.mockResolvedValue(bloquesMock);

    const query = {
      servicioId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      fecha: '2026-09-07',
      peluqueroId: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
    };

    const resultado = await controller.consultarDisponibilidad(query);

    expect(serviceMock.obtenerDisponibilidad).toHaveBeenCalledWith({
      servicioId: query.servicioId,
      fecha: query.fecha,
      peluqueroId: query.peluqueroId,
    });

    expect(resultado).toEqual({
      fecha: '2026-09-07',
      servicioId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      peluqueroId: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      bloques: bloquesMock,
    });
  });

  it('should call disponibilidadService.obtenerDisponibilidad and return shaped response without peluqueroId (null)', async () => {
    const bloquesMock = [
      {
        horaInicio: '09:00',
        horaFin: '09:30',
        peluquerosDisponibles: ['pel-1', 'pel-2'],
      },
    ];

    serviceMock.obtenerDisponibilidad.mockResolvedValue(bloquesMock);

    const query = {
      servicioId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      fecha: '2026-09-07',
    };

    const resultado = await controller.consultarDisponibilidad(query);

    expect(serviceMock.obtenerDisponibilidad).toHaveBeenCalledWith({
      servicioId: query.servicioId,
      fecha: query.fecha,
      peluqueroId: undefined,
    });

    expect(resultado).toEqual({
      fecha: '2026-09-07',
      servicioId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      peluqueroId: null,
      bloques: bloquesMock,
    });
  });
});
