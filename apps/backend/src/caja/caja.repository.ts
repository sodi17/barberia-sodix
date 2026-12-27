import { Inject, Injectable } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

export interface FilaMovimientoCaja {
  id: string;
  reservaId: string;
  monto: string;
  medioPago: 'EFECTIVO' | 'YAPE' | 'TARJETA';
  tipo: 'INGRESO' | 'REEMBOLSO';
  origen: 'WEB' | 'LOCAL';
  nota: string | null;
  createdAt: Date | string;
  clienteNombre: string;
  servicioNombre: string;
  peluqueroNombre: string;
}

export interface FilaPendienteCobro {
  reservaId: string;
  fechaHoraInicio: Date | string;
  estadoReserva: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  servicioNombre: string;
  peluqueroNombre: string;
  precioTotal: string;
  montoAbonado: string | null;
  saldoPendiente: string | null;
}

@Injectable()
export class CajaRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  async obtenerMovimientosRango(
    inicioDia: Date,
    finDia: Date,
  ): Promise<FilaMovimientoCaja[]> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('movimientos_caja as mc')
      .innerJoin('reservas as r', 'r.id', 'mc.reserva_id')
      .innerJoin('usuarios as cli', 'cli.id', 'r.cliente_id')
      .innerJoin('usuarios as pel', 'pel.id', 'r.peluquero_id')
      .innerJoin('servicios as s', 's.id', 'r.servicio_id')
      .select([
        'mc.id',
        'mc.reserva_id as reservaId',
        'mc.monto',
        'mc.medio_pago as medioPago',
        'mc.tipo',
        'mc.origen',
        'mc.nota',
        'mc.created_at as createdAt',
        'cli.nombre as clienteNombre',
        's.nombre as servicioNombre',
        'pel.nombre as peluqueroNombre',
      ])
      .where('mc.created_at', '>=', inicioDia)
      .where('mc.created_at', '<', finDia);
    if (barberiaId) query = query.where('mc.barberia_id', '=', barberiaId);
    return (await query.orderBy('mc.created_at', 'desc').execute()) as FilaMovimientoCaja[];
  }

  async obtenerPendientesCobroRango(
    inicioDia: Date,
    finDia: Date,
  ): Promise<FilaPendienteCobro[]> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas as r')
      .innerJoin('usuarios as cli', 'cli.id', 'r.cliente_id')
      .innerJoin('usuarios as pel', 'pel.id', 'r.peluquero_id')
      .innerJoin('servicios as s', 's.id', 'r.servicio_id')
      .leftJoin('pagos as p', 'p.reserva_id', 'r.id')
      .select([
        'r.id as reservaId',
        'r.fecha_hora_inicio as fechaHoraInicio',
        'r.estado as estadoReserva',
        'cli.nombre as clienteNombre',
        'cli.telefono as clienteTelefono',
        's.nombre as servicioNombre',
        'pel.nombre as peluqueroNombre',
        'r.precio_snapshot as precioTotal',
        'p.monto_abono as montoAbonado',
        'p.saldo_pendiente as saldoPendiente',
      ])
      .where('r.fecha_hora_inicio', '>=', inicioDia)
      .where('r.fecha_hora_inicio', '<', finDia)
      .where('r.estado', 'in', ['CONFIRMADA', 'COMPLETADA'])
      .where((eb) =>
        eb.or([
          eb('p.id', 'is', null),
          eb(sql`p.saldo_pendiente::numeric`, '>', 0),
        ]),
      );
    if (barberiaId) query = query.where('r.barberia_id', '=', barberiaId);
    return (await query.orderBy('r.fecha_hora_inicio', 'asc').execute()) as FilaPendienteCobro[];
  }
}
