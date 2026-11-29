import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AdminCalendarioService } from './admin-calendario.service';
import {
  AdminCalendarioRepository,
  type FilaReservaCalendarioAdmin,
  type FilaPeluqueroAdmin,
} from './admin-calendario.repository';

describe('AdminCalendarioService (F-36, T-063)', () => {
  let service: AdminCalendarioService;
  let mockRepo: Partial<AdminCalendarioRepository>;

  const mockPeluqueros: FilaPeluqueroAdmin[] = [
    {
      id: 'pel-1',
      nombre: 'Carlos Estilista',
      email: 'carlos@sodix.pe',
      telefono: '+51987654321',
      especialidad: 'Cortes Clásicos',
      fotoUrl: 'https://example.com/carlos.jpg',
      activo: true,
    },
    {
      id: 'pel-2',
      nombre: 'Diego Barber',
      email: 'diego@sodix.pe',
      telefono: '+51999888777',
      especialidad: 'Barba & Diseños',
      fotoUrl: null,
      activo: true,
    },
  ];

  const mockReservas: FilaReservaCalendarioAdmin[] = [
    {
      id: 'res-1',
      clienteId: 'cli-1',
      clienteNombre: 'Pedro Cliente',
      clienteEmail: 'pedro@gmail.com',
      clienteTelefono: '+51911223344',
      peluqueroId: 'pel-1',
      peluqueroNombre: 'Carlos Estilista',
      servicioId: 'srv-1',
      servicioNombre: 'Corte Clásico',
      fechaHoraInicio: '2026-09-15T10:00:00.000Z',
      fechaHoraFin: '2026-09-15T10:45:00.000Z',
      precioSnapshot: '45.00',
      duracionSnapshotMinutos: 45,
      estado: 'CONFIRMADA',
      pagoId: 'pago-1',
      pagoMontoAbono: '20.00',
      pagoSaldoPendiente: '25.00',
      pagoMedioPago: 'TARJETA',
      pagoEstado: 'APROBADO',
    },
    {
      id: 'res-2',
      clienteId: 'cli-2',
      clienteNombre: 'Mario Cliente',
      clienteEmail: 'mario@gmail.com',
      clienteTelefono: '+51955667788',
      peluqueroId: 'pel-2',
      peluqueroNombre: 'Diego Barber',
      servicioId: 'srv-2',
      servicioNombre: 'Perfilado de Barba',
      fechaHoraInicio: '2026-09-15T11:00:00.000Z',
      fechaHoraFin: '2026-09-15T11:30:00.000Z',
      precioSnapshot: '30.00',
      duracionSnapshotMinutos: 30,
      estado: 'COMPLETADA',
      pagoId: 'pago-2',
      pagoMontoAbono: '30.00',
      pagoSaldoPendiente: '0.00',
      pagoMedioPago: 'YAPE',
      pagoEstado: 'APROBADO',
    },
    {
      id: 'res-3',
      clienteId: 'cli-3',
      clienteNombre: 'Luis Cancelado',
      clienteEmail: 'luis@gmail.com',
      clienteTelefono: null,
      peluqueroId: 'pel-1',
      peluqueroNombre: 'Carlos Estilista',
      servicioId: 'srv-1',
      servicioNombre: 'Corte Clásico',
      fechaHoraInicio: '2026-09-16T15:00:00.000Z',
      fechaHoraFin: '2026-09-16T15:45:00.000Z',
      precioSnapshot: '45.00',
      duracionSnapshotMinutos: 45,
      estado: 'CANCELADA',
      pagoId: null,
      pagoMontoAbono: null,
      pagoSaldoPendiente: null,
      pagoMedioPago: null,
      pagoEstado: null,
    },
  ];

  beforeEach(() => {
    mockRepo = {
      listarReservasRango: vi.fn().mockResolvedValue(mockReservas),
      listarPeluqueros: vi.fn().mockResolvedValue(mockPeluqueros),
      listarExcepcionesRango: vi.fn().mockResolvedValue([
        {
          id: 'exc-1',
          peluqueroId: null,
          fecha: '2026-09-18',
          tipo: 'CIERRE',
          horaInicio: null,
          horaFin: null,
          motivo: 'Feriado Local',
        },
      ]),
      listarHorariosLaborales: vi.fn().mockResolvedValue([
        {
          peluqueroId: 'pel-1',
          diaSemana: 1,
          horaInicio: '09:00:00',
          horaFin: '18:00:00',
        },
      ]),
    };

    service = new AdminCalendarioService(mockRepo as AdminCalendarioRepository);
  });

  it('1. Returns general calendar with multi-barber appointments and accurate metrics', async () => {
    const res = await service.obtenerCalendarioGeneral({
      desde: '2026-09-14',
      hasta: '2026-09-20',
    });

    expect(res.fechaInicio).toBe('2026-09-14');
    expect(res.fechaFin).toBe('2026-09-20');
    expect(res.peluqueros.length).toBe(2);
    expect(res.reservas.length).toBe(3);

    // Summary metrics
    expect(res.resumen.totalReservas).toBe(3);
    expect(res.resumen.confirmadas).toBe(1);
    expect(res.resumen.completadas).toBe(1);
    expect(res.resumen.canceladas).toBe(1);
    expect(res.resumen.ingresosTotales).toBe(75.0); // 45 (confirmada) + 30 (completada)

    // Exceptions & working hours
    expect(res.excepciones.length).toBe(1);
    expect(res.excepciones[0].motivo).toBe('Feriado Local');
    expect(res.horariosLaborales.length).toBe(1);
  });

  it('2. Resolves week range correctly from reference date (Monday to Sunday)', () => {
    // 2026-09-16 is a Wednesday
    const rango = service.resolverRangoFechas({
      fecha: '2026-09-16',
      vista: 'semana',
    });

    expect(rango.fechaInicio).toBe('2026-09-14'); // Monday
    expect(rango.fechaFin).toBe('2026-09-20'); // Sunday
    expect(rango.vista).toBe('semana');
  });

  it('3. Resolves day and month views correctly', () => {
    const rangoDia = service.resolverRangoFechas({
      fecha: '2026-09-16',
      vista: 'dia',
    });
    expect(rangoDia.fechaInicio).toBe('2026-09-16');
    expect(rangoDia.fechaFin).toBe('2026-09-16');

    const rangoMes = service.resolverRangoFechas({
      fecha: '2026-09-16',
      vista: 'mes',
    });
    expect(rangoMes.fechaInicio).toBe('2026-09-01');
    expect(rangoMes.fechaFin).toBe('2026-09-30');
  });
});
