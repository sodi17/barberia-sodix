import { Inject, Injectable } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '../database/database.module';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

export interface FilaReservaAdminListado {
  id: string;
  clienteId: string;
  clienteNombre: string;
  clienteEmail: string;
  clienteTelefono: string | null;
  peluqueroId: string;
  peluqueroNombre: string;
  peluqueroEmail: string;
  servicioId: string;
  servicioNombre: string;
  fechaHoraInicio: string | Date;
  fechaHoraFin: string | Date;
  precioSnapshot: string | number;
  duracionSnapshotMinutos: number;
  estado: string;
  createdAt: string | Date;
  pagoId: string | null;
  pagoMontoAbono: string | number | null;
  pagoSaldoPendiente: string | number | null;
  pagoMedioPago: string | null;
  pagoEstado: string | null;
}

export interface FiltrosListadoReservasAdmin {
  busqueda?: string;
  estado?: string;
  peluqueroId?: string | null;
  inicioIntervalo?: Date;
  finIntervalo?: Date;
  orden?: 'ASC' | 'DESC';
  limite?: number;
  offset?: number;
}

@Injectable()
export class AdminReservasRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Lista reservas con filtros aplicados y paginación (F-34, T-065).
   */
  async listarReservas(
    filtros: FiltrosListadoReservasAdmin,
  ): Promise<FilaReservaAdminListado[]> {
    let query = this.db
      .selectFrom('reservas as r')
      .innerJoin('usuarios as cli', 'cli.id', 'r.cliente_id')
      .innerJoin('usuarios as pel', 'pel.id', 'r.peluquero_id')
      .innerJoin('servicios as s', 's.id', 'r.servicio_id')
      .leftJoin('pagos as p', 'p.reserva_id', 'r.id')
      .select([
        'r.id',
        'r.cliente_id as clienteId',
        'cli.nombre as clienteNombre',
        'cli.email as clienteEmail',
        'cli.telefono as clienteTelefono',
        'r.peluquero_id as peluqueroId',
        'pel.nombre as peluqueroNombre',
        'pel.email as peluqueroEmail',
        'r.servicio_id as servicioId',
        's.nombre as servicioNombre',
        'r.fecha_hora_inicio as fechaHoraInicio',
        'r.fecha_hora_fin as fechaHoraFin',
        'r.precio_snapshot as precioSnapshot',
        'r.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'r.estado',
        'r.created_at as createdAt',
        'p.id as pagoId',
        'p.monto_abono as pagoMontoAbono',
        'p.saldo_pendiente as pagoSaldoPendiente',
        'p.medio_pago as pagoMedioPago',
        'p.estado as pagoEstado',
      ]);

    query = this.aplicarFiltros(query, filtros);

    const direccion = filtros.orden === 'ASC' ? 'asc' : 'desc';
    query = query.orderBy('r.fecha_hora_inicio', direccion);

    if (filtros.limite) {
      query = query.limit(filtros.limite);
    }
    if (filtros.offset) {
      query = query.offset(filtros.offset);
    }

    return await query.execute();
  }

  /**
   * Cuenta el total de reservas que cumplen los filtros.
   */
  async contarReservas(filtros: FiltrosListadoReservasAdmin): Promise<number> {
    let query = this.db
      .selectFrom('reservas as r')
      .innerJoin('usuarios as cli', 'cli.id', 'r.cliente_id')
      .innerJoin('usuarios as pel', 'pel.id', 'r.peluquero_id')
      .innerJoin('servicios as s', 's.id', 'r.servicio_id')
      .select((eb) => eb.fn.count<string>('r.id').as('total'));

    query = this.aplicarFiltros(query, filtros);

    const res = await query.executeTakeFirst();
    return Number(res?.total || 0);
  }

  /**
   * Obtiene agregados de resumen sobre el conjunto de reservas filtrado.
   */
  async obtenerResumen(filtros: FiltrosListadoReservasAdmin) {
    let query = this.db
      .selectFrom('reservas as r')
      .innerJoin('usuarios as cli', 'cli.id', 'r.cliente_id')
      .innerJoin('usuarios as pel', 'pel.id', 'r.peluquero_id')
      .innerJoin('servicios as s', 's.id', 'r.servicio_id')
      .select([
        'r.estado',
        'r.precio_snapshot as precioSnapshot',
      ]);

    query = this.aplicarFiltros(query, filtros);

    return await query.execute();
  }

  /**
   * Reasigna el peluquero de una reserva existente (F-34, T-067).
   */
  async reasignarPeluquero(reservaId: string, peluqueroId: string) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .updateTable('reservas')
      .set({ peluquero_id: peluqueroId })
      .where('id', '=', reservaId);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    return await query.returningAll().executeTakeFirst();
  }

  /**
   * Obtiene la fila de una reserva por su ID con datos del cliente, peluquero, servicio y pago.
   */
  async obtenerDetalleReserva(
    reservaId: string,
  ): Promise<FilaReservaAdminListado | undefined> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas as r')
      .innerJoin('usuarios as cli', 'cli.id', 'r.cliente_id')
      .innerJoin('usuarios as pel', 'pel.id', 'r.peluquero_id')
      .innerJoin('servicios as s', 's.id', 'r.servicio_id')
      .leftJoin('pagos as p', 'p.reserva_id', 'r.id')
      .select([
        'r.id',
        'r.cliente_id as clienteId',
        'cli.nombre as clienteNombre',
        'cli.email as clienteEmail',
        'cli.telefono as clienteTelefono',
        'r.peluquero_id as peluqueroId',
        'pel.nombre as peluqueroNombre',
        'pel.email as peluqueroEmail',
        'r.servicio_id as servicioId',
        's.nombre as servicioNombre',
        'r.fecha_hora_inicio as fechaHoraInicio',
        'r.fecha_hora_fin as fechaHoraFin',
        'r.precio_snapshot as precioSnapshot',
        'r.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'r.estado',
        'r.created_at as createdAt',
        'p.id as pagoId',
        'p.monto_abono as pagoMontoAbono',
        'p.saldo_pendiente as pagoSaldoPendiente',
        'p.medio_pago as pagoMedioPago',
        'p.estado as pagoEstado',
      ])
      .where('r.id', '=', reservaId);
    if (barberiaId) {
      query = query.where('r.barberia_id', '=', barberiaId);
    }
    return await query.executeTakeFirst();
  }

  private aplicarFiltros(query: any, filtros: FiltrosListadoReservasAdmin) {
    const barberiaId = getCurrentBarberiaId();
    if (barberiaId) {
      query = query.where('r.barberia_id', '=', barberiaId);
    }

    if (filtros.busqueda && filtros.busqueda.trim()) {
      const q = `%${filtros.busqueda.trim()}%`;
      query = query.where(
        sql<boolean>`(
          cli.nombre ILIKE ${q} OR
          cli.email ILIKE ${q} OR
          COALESCE(cli.telefono, '') ILIKE ${q} OR
          s.nombre ILIKE ${q}
        )`,
      );
    }

    if (filtros.estado && filtros.estado !== 'TODOS') {
      query = query.where('r.estado', '=', filtros.estado);
    }

    if (filtros.peluqueroId) {
      query = query.where('r.peluquero_id', '=', filtros.peluqueroId);
    }

    if (filtros.inicioIntervalo) {
      query = query.where('r.fecha_hora_inicio', '>=', filtros.inicioIntervalo);
    }

    if (filtros.finIntervalo) {
      query = query.where('r.fecha_hora_inicio', '<=', filtros.finIntervalo);
    }

    return query;
  }
}
