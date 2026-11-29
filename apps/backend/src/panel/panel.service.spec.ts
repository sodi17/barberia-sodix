import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PanelService } from './panel.service';
import { PanelRepository } from './panel.repository';

describe('PanelService Unit Tests (T-077)', () => {
  let service: PanelService;
  let panelRepoMock: any;

  beforeEach(() => {
    panelRepoMock = {
      obtenerPerfilPeluquero: vi.fn(),
      actualizarPerfilPeluquero: vi.fn(),
      listarCitasPorPeluqueroYFechas: vi.fn(),
      obtenerCitaPorId: vi.fn(),
      actualizarEstadoCita: vi.fn(),
      crearBloqueoHorario: vi.fn(),
      crearBloqueosEnLote: vi.fn(),
      listarReservasRecientesPorPeluquero: vi.fn(),
    };
    service = new PanelService(panelRepoMock as PanelRepository);
  });

  describe('T-077: obtenerNotificaciones', () => {
    it('1. Retorna lista formateada con recorte de codigo de 8 caracteres y ventana de 48h', async () => {
      const peluqueroId = 'pel-123';
      const fechaInicio = new Date('2026-10-15T15:00:00.000Z');
      const fechaFin = new Date('2026-10-15T15:30:00.000Z');
      const updatedAt = new Date('2026-10-14T10:00:00.000Z');

      const mockFilas = [
        {
          id: 'abcdef12-3456-7890-abcd-ef1234567890',
          peluqueroId,
          fechaHoraInicio: fechaInicio,
          fechaHoraFin: fechaFin,
          estado: 'CONFIRMADA',
          precioSnapshot: '40.00',
          duracionSnapshotMinutos: 30,
          reprogramadaAt: null,
          updatedAt,
          servicioId: 'serv-1',
          servicioNombre: 'Corte Degradado',
          servicioDescripcion: 'Fade moderno',
          servicioDuracionMinutos: 30,
          servicioPrecio: '40.00',
          clienteId: 'cli-1',
          clienteNombre: 'Rodrigo Paz',
          clienteTelefono: '987111222',
          clienteEmail: 'rodrigo@test.com',
          pagoId: 'pago-1',
          pagoEstado: 'APROBADO',
          pagoMontoAbono: '40.00',
          pagoSaldoPendiente: '0.00',
          pagoMedioPago: 'TARJETA',
          pagoCulqiChargeId: 'chr_123',
        },
      ];

      panelRepoMock.listarReservasRecientesPorPeluquero.mockResolvedValue(mockFilas);

      const result = await service.obtenerNotificaciones(peluqueroId, 48);

      expect(panelRepoMock.listarReservasRecientesPorPeluquero).toHaveBeenCalledWith(
        peluqueroId,
        48,
        20,
      );
      expect(result.total).toBe(1);
      expect(result.ventanaHoras).toBe(48);
      expect(result.notificaciones).toHaveLength(1);

      const item = result.notificaciones[0];
      expect(item.id).toBe('abcdef12-3456-7890-abcd-ef1234567890');
      // "codigo" es id.slice(0, 8).toUpperCase()
      expect(item.codigo).toBe('ABCDEF12');
      expect(item.clienteNombre).toBe('Rodrigo Paz');
      expect(item.clienteTelefono).toBe('987111222');
      expect(item.servicioNombre).toBe('Corte Degradado');
      expect(item.montoAbonado).toBe('40.00');
      expect(item.confirmadaAt).toBe(updatedAt.toISOString());
    });

    it('2. Retorna array vacío cuando no hay reservas recientes', async () => {
      panelRepoMock.listarReservasRecientesPorPeluquero.mockResolvedValue([]);

      const result = await service.obtenerNotificaciones('pel-vacio', 48);

      expect(result.total).toBe(0);
      expect(result.ventanaHoras).toBe(48);
      expect(result.notificaciones).toEqual([]);
    });
  });
});
