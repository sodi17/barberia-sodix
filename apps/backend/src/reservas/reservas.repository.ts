import { Inject, Injectable } from '@nestjs/common';
import { Kysely, type Insertable, type Selectable } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type {
  Database,
  ReservasTable,
  ServiciosTable,
  UsuariosTable,
  EstadoReserva,
} from '../database/schema';

@Injectable()
export class ReservasRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Inserta una nueva reserva en la tabla reservas.
   */
  async insertar(datos: Insertable<ReservasTable>): Promise<Selectable<ReservasTable>> {
    const barberiaId = getCurrentBarberiaId();
    return await this.db
      .insertInto('reservas')
      .values({
        ...(barberiaId ? { barberia_id: barberiaId } : {}),
        ...datos,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Obtiene un servicio activo por su ID.
   */
  async obtenerServicioActivo(id: string): Promise<Selectable<ServiciosTable> | undefined> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('servicios')
      .selectAll()
      .where('id', '=', id)
      .where('activo', '=', true);
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    return await query.executeTakeFirst();
  }

  /**
   * Obtiene un usuario con rol 'PELUQUERO' y activo por su ID.
   */
  async obtenerPeluqueroActivo(id: string): Promise<Selectable<UsuariosTable> | undefined> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios')
      .selectAll()
      .where('id', '=', id)
      .where('rol', '=', 'PELUQUERO')
      .where('activo', '=', true);
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    return await query.executeTakeFirst();
  }

  /**
   * Lee ventana_reserva_temporal_minutos de la tabla configuracion (default 10).
   */
  async obtenerVentanaReservaTemporalMinutos(): Promise<number> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('configuracion')
      .select('valor')
      .where('clave', '=', 'ventana_reserva_temporal_minutos');
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    const config = await query.executeTakeFirst();

    return Number(config?.valor ?? 10);
  }

  /**
   * Lee limite_cancelacion_horas de la tabla configuracion (default 2 horas, RN-05).
   */
  async obtenerLimiteCancelacionHoras(): Promise<number> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('configuracion')
      .select('valor')
      .where('clave', '=', 'limite_cancelacion_horas');
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    const config = await query.executeTakeFirst();

    return Number(config?.valor ?? 2);
  }

  /**
   * Lee max_reprogramaciones_por_reserva de la tabla configuracion (default 1).
   */
  async obtenerMaxReprogramaciones(): Promise<number> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('configuracion')
      .select('valor')
      .where('clave', '=', 'max_reprogramaciones_por_reserva');
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    const config = await query.executeTakeFirst();

    return Number(config?.valor ?? 1);
  }

  /**
   * Busca reservas en estado PENDIENTE_PAGO que se solapen en el tiempo con [inicio, fin)
   * para el peluquero o para el cliente.
   */
  async buscarConflictosPendientes(params: {
    peluqueroId: string;
    clienteId: string;
    inicio: Date;
    fin: Date;
  }): Promise<Selectable<ReservasTable>[]> {
    const { peluqueroId, clienteId, inicio, fin } = params;

    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas')
      .selectAll()
      .where('estado', '=', 'PENDIENTE_PAGO');
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);

    return await query
      .where((eb) =>
        eb.or([
          eb('peluquero_id', '=', peluqueroId),
          eb('cliente_id', '=', clienteId),
        ]),
      )
      .where('fecha_hora_inicio', '<', fin)
      .where('fecha_hora_fin', '>', inicio)
      .execute();
  }

  /**
   * Actualiza el estado de una reserva por su ID.
   */
  async actualizarEstado(id: string, nuevoEstado: EstadoReserva): Promise<void> {
    await this.db
      .updateTable('reservas')
      .set({ estado: nuevoEstado })
      .where('id', '=', id)
      .execute();
  }

  /**
   * Cancela todas las reservas en PENDIENTE_PAGO que hayan superado la ventana temporal.
   */
  async cancelarReservasPendientesVencidas(): Promise<number> {
    const ventanaMinutos = await this.obtenerVentanaReservaTemporalMinutos();
    const limiteExpiracion = new Date(Date.now() - ventanaMinutos * 60 * 1000);

    const result = await this.db
      .updateTable('reservas')
      .set({ estado: 'CANCELADA' })
      .where('estado', '=', 'PENDIENTE_PAGO')
      .where('created_at', '<=', limiteExpiracion)
      .executeTakeFirst();

    return Number(result.numUpdatedRows || 0);
  }

  /**
   * Busca una reserva por su ID.
   */
  async buscarPorId(id: string): Promise<Selectable<ReservasTable> | undefined> {
    return await this.db
      .selectFrom('reservas')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  /**
   * Actualiza el horario y estilista de una reserva existente (reprogramación in-situ).
   */
  async actualizarHorario(
    id: string,
    datos: {
      fechaHoraInicio: Date;
      fechaHoraFin: Date;
      peluqueroId: string;
      servicioId?: string;
      contadorReprogramaciones: number;
    },
  ): Promise<Selectable<ReservasTable>> {
    return await this.db
      .updateTable('reservas')
      .set({
        fecha_hora_inicio: datos.fechaHoraInicio,
        fecha_hora_fin: datos.fechaHoraFin,
        peluquero_id: datos.peluqueroId,
        ...(datos.servicioId ? { servicio_id: datos.servicioId } : {}),
        reprogramada_at: new Date(),
        contador_reprogramaciones: datos.contadorReprogramaciones,
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Lista todas las reservas de un cliente con datos completos de servicio, estilista y pago (T-049).
   */
  async listarPorClienteId(clienteId: string): Promise<any[]> {
    return await this.db
      .selectFrom('reservas')
      .innerJoin('servicios', 'servicios.id', 'reservas.servicio_id')
      .innerJoin('usuarios as peluqueros', 'peluqueros.id', 'reservas.peluquero_id')
      .leftJoin('perfiles_peluquero', 'perfiles_peluquero.usuario_id', 'peluqueros.id')
      .leftJoin('pagos', 'pagos.reserva_id', 'reservas.id')
      .select([
        'reservas.id as id',
        'reservas.cliente_id as clienteId',
        'reservas.peluquero_id as peluqueroId',
        'reservas.servicio_id as servicioId',
        'reservas.fecha_hora_inicio as fechaHoraInicio',
        'reservas.fecha_hora_fin as fechaHoraFin',
        'reservas.estado as estado',
        'reservas.precio_snapshot as precioSnapshot',
        'reservas.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'reservas.reprogramada_at as reprogramadaAt',
        'reservas.contador_reprogramaciones as contadorReprogramaciones',
        'reservas.created_at as createdAt',
        'reservas.updated_at as updatedAt',
        'servicios.nombre as servicioNombre',
        'servicios.duracion_minutos as servicioDuracionMinutos',
        'peluqueros.nombre as peluqueroNombre',
        'perfiles_peluquero.especialidad as peluqueroEspecialidad',
        'perfiles_peluquero.foto_url as peluqueroFotoUrl',
        'pagos.id as pagoId',
        'pagos.estado as pagoEstado',
        'pagos.monto_abono as pagoMontoAbono',
        'pagos.saldo_pendiente as pagoSaldoPendiente',
        'pagos.medio_pago as pagoMedioPago',
        'pagos.culqi_charge_id as pagoCulqiChargeId',
      ])
      .where('reservas.cliente_id', '=', clienteId)
      .orderBy('reservas.fecha_hora_inicio', 'asc')
      .execute();
  }

  /**
   * Obtiene el detalle completo de una reserva por su ID con joins a servicios, peluqueros y pagos (T-050).
   */
  async obtenerDetallePorId(id: string): Promise<any | undefined> {
    return await this.db
      .selectFrom('reservas')
      .innerJoin('servicios', 'servicios.id', 'reservas.servicio_id')
      .innerJoin('usuarios as peluqueros', 'peluqueros.id', 'reservas.peluquero_id')
      .innerJoin('usuarios as clientes', 'clientes.id', 'reservas.cliente_id')
      .leftJoin('perfiles_peluquero', 'perfiles_peluquero.usuario_id', 'peluqueros.id')
      .leftJoin('pagos', 'pagos.reserva_id', 'reservas.id')
      .select([
        'reservas.id as id',
        'reservas.cliente_id as clienteId',
        'clientes.nombre as clienteNombre',
        'clientes.email as clienteEmail',
        'reservas.peluquero_id as peluqueroId',
        'reservas.servicio_id as servicioId',
        'reservas.fecha_hora_inicio as fechaHoraInicio',
        'reservas.fecha_hora_fin as fechaHoraFin',
        'reservas.estado as estado',
        'reservas.precio_snapshot as precioSnapshot',
        'reservas.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'reservas.reprogramada_at as reprogramadaAt',
        'reservas.contador_reprogramaciones as contadorReprogramaciones',
        'reservas.created_at as createdAt',
        'reservas.updated_at as updatedAt',
        'servicios.nombre as servicioNombre',
        'servicios.descripcion as servicioDescripcion',
        'servicios.duracion_minutos as servicioDuracionMinutos',
        'peluqueros.nombre as peluqueroNombre',
        'perfiles_peluquero.especialidad as peluqueroEspecialidad',
        'perfiles_peluquero.foto_url as peluqueroFotoUrl',
        'pagos.id as pagoId',
        'pagos.estado as pagoEstado',
        'pagos.monto_abono as pagoMontoAbono',
        'pagos.saldo_pendiente as pagoSaldoPendiente',
        'pagos.medio_pago as pagoMedioPago',
        'pagos.culqi_charge_id as pagoCulqiChargeId',
        'pagos.monto_reembolsado as pagoMontoReembolsado',
        'pagos.monto_retenido as pagoMontoRetenido',
        'pagos.culqi_refund_id as pagoCulqiRefundId',
      ])
      .where('reservas.id', '=', id)
      .executeTakeFirst();
  }
}

