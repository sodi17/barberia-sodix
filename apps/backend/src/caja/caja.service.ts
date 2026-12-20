import { Injectable } from '@nestjs/common';
import type {
  CajaDiariaResponse,
  MovimientoCajaDto,
  PendienteCobroCajaDto,
} from '@barberia-sodix/shared';
import { CajaRepository } from './caja.repository';

@Injectable()
export class CajaService {
  constructor(private readonly cajaRepo: CajaRepository) {}

  private obtenerFechaHoyLima(): string {
    return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  async obtenerCajaDiaria(fechaParam?: string): Promise<CajaDiariaResponse> {
    const fecha = fechaParam || this.obtenerFechaHoyLima();
    const inicioDia = new Date(`${fecha}T00:00:00-05:00`);
    const finDia = new Date(inicioDia.getTime() + 24 * 60 * 60 * 1000);

    const [filasMovimientos, filasPendientes] = await Promise.all([
      this.cajaRepo.obtenerMovimientosRango(inicioDia, finDia),
      this.cajaRepo.obtenerPendientesCobroRango(inicioDia, finDia),
    ]);

    let totalIngresos = 0;
    let totalReembolsos = 0;
    const porMedioPago = {
      EFECTIVO: 0,
      YAPE: 0,
      TARJETA: 0,
    };

    const movimientos: MovimientoCajaDto[] = filasMovimientos.map((m) => {
      const monto = Number(m.monto) || 0;
      if (m.tipo === 'INGRESO') {
        totalIngresos += monto;
        porMedioPago[m.medioPago] = Number(
          (porMedioPago[m.medioPago] + monto).toFixed(2),
        );
      } else {
        totalReembolsos += monto;
      }

      return {
        id: m.id,
        reservaId: m.reservaId,
        monto: Number(monto.toFixed(2)),
        medioPago: m.medioPago,
        tipo: m.tipo,
        origen: m.origen,
        nota: m.nota,
        createdAt:
          m.createdAt instanceof Date
            ? m.createdAt.toISOString()
            : String(m.createdAt),
        clienteNombre: m.clienteNombre,
        servicioNombre: m.servicioNombre,
        peluqueroNombre: m.peluqueroNombre,
      };
    });

    let totalPorCobrarHoy = 0;
    const pendientesCobro: PendienteCobroCajaDto[] = filasPendientes.map(
      (p) => {
        const precioTotal = Number(p.precioTotal) || 0;
        const montoAbonado = Number(p.montoAbonado || 0);
        const saldoPendiente =
          p.saldoPendiente !== null
            ? Number(p.saldoPendiente)
            : Math.max(0, precioTotal - montoAbonado);

        totalPorCobrarHoy += saldoPendiente;

        return {
          reservaId: p.reservaId,
          fechaHoraInicio:
            p.fechaHoraInicio instanceof Date
              ? p.fechaHoraInicio.toISOString()
              : String(p.fechaHoraInicio),
          estadoReserva: p.estadoReserva,
          clienteNombre: p.clienteNombre,
          clienteTelefono: p.clienteTelefono,
          servicioNombre: p.servicioNombre,
          peluqueroNombre: p.peluqueroNombre,
          precioTotal: Number(precioTotal.toFixed(2)),
          montoAbonado: Number(montoAbonado.toFixed(2)),
          saldoPendiente: Number(saldoPendiente.toFixed(2)),
        };
      },
    );

    const netoCaja = Number((totalIngresos - totalReembolsos).toFixed(2));

    return {
      fecha,
      resumen: {
        totalIngresos: Number(totalIngresos.toFixed(2)),
        totalReembolsos: Number(totalReembolsos.toFixed(2)),
        netoCaja,
        porMedioPago,
        totalPorCobrarHoy: Number(totalPorCobrarHoy.toFixed(2)),
      },
      movimientos,
      pendientesCobro,
    };
  }
}
