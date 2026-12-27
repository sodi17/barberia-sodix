import { Inject, Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

export interface FilaAgendaReserva {
  id: string;
  peluqueroId: string;
  fechaHoraInicio: Date;
  fechaHoraFin: Date;
  estado: string;
  precioSnapshot: string;
  duracionSnapshotMinutos: number;
  reprogramadaAt: Date | null;
  servicioId: string;
  servicioNombre: string;
  servicioDescripcion: string | null;
  servicioDuracionMinutos: number;
  servicioPrecio: string;
  clienteId: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  clienteEmail: string;
  pagoId: string | null;
  pagoEstado: string | null;
  pagoMontoAbono: string | null;
  pagoSaldoPendiente: string | null;
  pagoMedioPago: string | null;
  pagoCulqiChargeId: string | null;
  updatedAt?: Date | null;
}

export interface DatosPerfilPeluquero {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  especialidad: string | null;
  bio: string | null;
  fotoUrl: string | null;
}

@Injectable()
export class PanelRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Obtiene los datos del perfil del peluquero autenticado (F-20, F-24, T-053, T-056).
   */
  async obtenerPerfilPeluquero(peluqueroId: string): Promise<DatosPerfilPeluquero | undefined> {
    return await this.db
      .selectFrom('usuarios')
      .leftJoin('perfiles_peluquero', 'perfiles_peluquero.usuario_id', 'usuarios.id')
      .select([
        'usuarios.id as id',
        'usuarios.nombre as nombre',
        'usuarios.email as email',
        'usuarios.telefono as telefono',
        'perfiles_peluquero.especialidad as especialidad',
        'perfiles_peluquero.bio as bio',
        'perfiles_peluquero.foto_url as fotoUrl',
      ])
      .where('usuarios.id', '=', peluqueroId)
      .where('usuarios.rol', '=', 'PELUQUERO')
      .executeTakeFirst();
  }

  /**
   * Actualiza los datos profesionales del peluquero en perfiles_peluquero (F-24, T-056).
   * Utiliza UPSERT sobre usuario_id para garantizar persistencia e idempotencia.
   */
  async actualizarPerfilPeluquero(
    peluqueroId: string,
    data: { especialidad?: string | null; bio?: string | null; fotoUrl?: string | null },
  ): Promise<DatosPerfilPeluquero | undefined> {
    await this.db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluqueroId,
        especialidad: data.especialidad ?? null,
        bio: data.bio ?? null,
        foto_url: data.fotoUrl ?? null,
      })
      .onConflict((oc) =>
        oc.column('usuario_id').doUpdateSet({
          ...(data.especialidad !== undefined && { especialidad: data.especialidad }),
          ...(data.bio !== undefined && { bio: data.bio }),
          ...(data.fotoUrl !== undefined && { foto_url: data.fotoUrl }),
        }),
      )
      .execute();

    return await this.obtenerPerfilPeluquero(peluqueroId);
  }

  /**
   * Lista las reservas asignadas exclusivamente a un peluquero en un rango de fechas (F-20, T-053).
   * Protegido contra IDOR: filtra estrictamente por peluquero_id.
   */
  async listarCitasPorPeluqueroYFechas(
    peluqueroId: string,
    fechaInicio: Date,
    fechaFin: Date,
  ): Promise<FilaAgendaReserva[]> {
    // Limpieza de reservas temporales PENDIENTE_PAGO vencidas (RN-12, CU-01 6b)
    const barberiaId = getCurrentBarberiaId();
    if (typeof this.db?.updateTable === 'function') {
      let configQuery = this.db
        .selectFrom('configuracion')
        .select(['valor'])
        .where('clave', '=', 'ventana_reserva_temporal_minutos');
      if (barberiaId) configQuery = configQuery.where('barberia_id', '=', barberiaId);
      const config = await configQuery.executeTakeFirst();

      const ventanaMinutos = Number(config?.valor ?? 10);
      const limiteExpiracion = new Date(Date.now() - ventanaMinutos * 60 * 1000);

      let cleanQuery = this.db
        .updateTable('reservas')
        .set({ estado: 'CANCELADA' })
        .where('estado', '=', 'PENDIENTE_PAGO')
        .where('created_at', '<=', limiteExpiracion);
      if (barberiaId) cleanQuery = cleanQuery.where('barberia_id', '=', barberiaId);
      await cleanQuery.execute();
    }

    return await this.db
      .selectFrom('reservas')
      .innerJoin('servicios', 'servicios.id', 'reservas.servicio_id')
      .innerJoin('usuarios as clientes', 'clientes.id', 'reservas.cliente_id')
      .leftJoin('pagos', 'pagos.reserva_id', 'reservas.id')
      .select([
        'reservas.id as id',
        'reservas.peluquero_id as peluqueroId',
        'reservas.fecha_hora_inicio as fechaHoraInicio',
        'reservas.fecha_hora_fin as fechaHoraFin',
        'reservas.estado as estado',
        'reservas.precio_snapshot as precioSnapshot',
        'reservas.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'reservas.reprogramada_at as reprogramadaAt',
        'servicios.id as servicioId',
        'servicios.nombre as servicioNombre',
        'servicios.descripcion as servicioDescripcion',
        'servicios.duracion_minutos as servicioDuracionMinutos',
        'servicios.precio as servicioPrecio',
        'clientes.id as clienteId',
        'clientes.nombre as clienteNombre',
        'clientes.telefono as clienteTelefono',
        'clientes.email as clienteEmail',
        'pagos.id as pagoId',
        'pagos.estado as pagoEstado',
        'pagos.monto_abono as pagoMontoAbono',
        'pagos.saldo_pendiente as pagoSaldoPendiente',
        'pagos.medio_pago as pagoMedioPago',
        'pagos.culqi_charge_id as pagoCulqiChargeId',
      ])
      .where('reservas.peluquero_id', '=', peluqueroId)
      .where('reservas.fecha_hora_inicio', '>=', fechaInicio)
      .where('reservas.fecha_hora_inicio', '<=', fechaFin)
      .orderBy('reservas.fecha_hora_inicio', 'asc')
      .execute();
  }

  /**
   * Obtiene los datos detallados de una cita por su ID (F-21, T-054).
   */
  async obtenerCitaPorId(citaId: string): Promise<FilaAgendaReserva | undefined> {
    return await this.db
      .selectFrom('reservas')
      .innerJoin('servicios', 'servicios.id', 'reservas.servicio_id')
      .innerJoin('usuarios as clientes', 'clientes.id', 'reservas.cliente_id')
      .leftJoin('pagos', 'pagos.reserva_id', 'reservas.id')
      .select([
        'reservas.id as id',
        'reservas.peluquero_id as peluqueroId',
        'reservas.fecha_hora_inicio as fechaHoraInicio',
        'reservas.fecha_hora_fin as fechaHoraFin',
        'reservas.estado as estado',
        'reservas.precio_snapshot as precioSnapshot',
        'reservas.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'reservas.reprogramada_at as reprogramadaAt',
        'servicios.id as servicioId',
        'servicios.nombre as servicioNombre',
        'servicios.descripcion as servicioDescripcion',
        'servicios.duracion_minutos as servicioDuracionMinutos',
        'servicios.precio as servicioPrecio',
        'clientes.id as clienteId',
        'clientes.nombre as clienteNombre',
        'clientes.telefono as clienteTelefono',
        'clientes.email as clienteEmail',
        'pagos.id as pagoId',
        'pagos.estado as pagoEstado',
        'pagos.monto_abono as pagoMontoAbono',
        'pagos.saldo_pendiente as pagoSaldoPendiente',
        'pagos.medio_pago as pagoMedioPago',
        'pagos.culqi_charge_id as pagoCulqiChargeId',
      ])
      .where('reservas.id', '=', citaId)
      .executeTakeFirst();
  }

  /**
   * Actualiza el estado de una reserva (F-22, T-054).
   */
  async actualizarEstadoCita(
    citaId: string,
    nuevoEstado: 'COMPLETADA' | 'NO_SHOW',
  ): Promise<{ id: string; estado: string } | undefined> {
    const res = await this.db
      .updateTable('reservas')
      .set({
        estado: nuevoEstado,
      })
      .where('id', '=', citaId)
      .returning(['id', 'estado'])
      .executeTakeFirst();

    return res;
  }

  /**
   * Registra un bloqueo de horario en excepciones_horario para un peluquero (F-23, T-055).
   * peluqueroId siempre es forzado al usuario autenticado.
   */
  async crearBloqueoHorario(params: {
    peluqueroId: string;
    fecha: string;
    tipo: 'CIERRE' | 'HORARIO_ESPECIAL';
    horaInicio?: string | null;
    horaFin?: string | null;
    motivo?: string | null;
  }): Promise<{
    id: string;
    peluqueroId: string | null;
    fecha: Date;
    tipo: string;
    horaInicio: string | null;
    horaFin: string | null;
    motivo: string | null;
  }> {
    const res = await this.db
      .insertInto('excepciones_horario')
      .values({
        peluquero_id: params.peluqueroId,
        fecha: params.fecha as any,
        tipo: params.tipo,
        hora_inicio: params.horaInicio ?? null,
        hora_fin: params.horaFin ?? null,
        motivo: params.motivo ?? null,
      })
      .returning([
        'id',
        'peluquero_id as peluqueroId',
        'fecha',
        'tipo',
        'hora_inicio as horaInicio',
        'hora_fin as horaFin',
        'motivo',
      ])
      .executeTakeFirstOrThrow();

    return res;
  }

  /**
   * Registra múltiples bloqueos de horario en excepciones_horario de forma atómica.
   */
  async crearBloqueosEnLote(
    items: Array<{
      peluqueroId: string;
      fecha: string;
      tipo: 'CIERRE' | 'HORARIO_ESPECIAL';
      horaInicio?: string | null;
      horaFin?: string | null;
      motivo?: string | null;
    }>,
  ): Promise<
    Array<{
      id: string;
      peluqueroId: string | null;
      fecha: Date;
      tipo: string;
      horaInicio: string | null;
      horaFin: string | null;
      motivo: string | null;
    }>
  > {
    if (items.length === 0) return [];

    const res = await this.db
      .insertInto('excepciones_horario')
      .values(
        items.map((item) => ({
          peluquero_id: item.peluqueroId,
          fecha: item.fecha as any,
          tipo: item.tipo,
          hora_inicio: item.horaInicio ?? null,
          hora_fin: item.horaFin ?? null,
          motivo: item.motivo ?? null,
        })),
      )
      .returning([
        'id',
        'peluquero_id as peluqueroId',
        'fecha',
        'tipo',
        'hora_inicio as horaInicio',
        'hora_fin as horaFin',
        'motivo',
      ])
      .execute();

    return res;
  }

  /**
   * Obtiene las reservas confirmadas recientemente asignadas al peluquero (T-077, F-20).
   *
   * LIMITACIÓN CONOCIDA (T-077):
   * Se utiliza `reservas.updated_at` como proxy de "recién confirmada" (por defecto últimas 48 horas)
   * para evitar crear una tabla nueva de notificaciones en la base de datos (enfoque liviano sin migraciones).
   * Cualquier UPDATE futuro sobre una reserva CONFIRMADA (no solo la confirmación del pago en sí)
   * provocará que vuelva a aparecer dentro de esta ventana de 48h.
   */
  async listarReservasRecientesPorPeluquero(
    peluqueroId: string,
    horasAtras: number = 48,
    limiteMaximo: number = 20,
  ): Promise<FilaAgendaReserva[]> {
    const fechaLimite = new Date(Date.now() - horasAtras * 60 * 60 * 1000);
    return await this.db
      .selectFrom('reservas')
      .innerJoin('servicios', 'servicios.id', 'reservas.servicio_id')
      .innerJoin('usuarios as clientes', 'clientes.id', 'reservas.cliente_id')
      .leftJoin('pagos', 'pagos.reserva_id', 'reservas.id')
      .select([
        'reservas.id as id',
        'reservas.peluquero_id as peluqueroId',
        'reservas.fecha_hora_inicio as fechaHoraInicio',
        'reservas.fecha_hora_fin as fechaHoraFin',
        'reservas.estado as estado',
        'reservas.precio_snapshot as precioSnapshot',
        'reservas.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'reservas.reprogramada_at as reprogramadaAt',
        'reservas.updated_at as updatedAt',
        'servicios.id as servicioId',
        'servicios.nombre as servicioNombre',
        'servicios.descripcion as servicioDescripcion',
        'servicios.duracion_minutos as servicioDuracionMinutos',
        'servicios.precio as servicioPrecio',
        'clientes.id as clienteId',
        'clientes.nombre as clienteNombre',
        'clientes.telefono as clienteTelefono',
        'clientes.email as clienteEmail',
        'pagos.id as pagoId',
        'pagos.estado as pagoEstado',
        'pagos.monto_abono as pagoMontoAbono',
        'pagos.saldo_pendiente as pagoSaldoPendiente',
        'pagos.medio_pago as pagoMedioPago',
        'pagos.culqi_charge_id as pagoCulqiChargeId',
      ])
      .where('reservas.peluquero_id', '=', peluqueroId)
      .where('reservas.estado', '=', 'CONFIRMADA')
      .where('reservas.updated_at', '>=', fechaLimite)
      .orderBy('reservas.updated_at', 'desc')
      .limit(limiteMaximo)
      .execute();
  }
}
