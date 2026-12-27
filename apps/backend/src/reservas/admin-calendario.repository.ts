import { Inject, Injectable } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '../database/database.module';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

export interface FilaReservaCalendarioAdmin {
  id: string;
  clienteId: string;
  clienteNombre: string;
  clienteEmail: string;
  clienteTelefono: string | null;
  peluqueroId: string;
  peluqueroNombre: string;
  servicioId: string;
  servicioNombre: string;
  fechaHoraInicio: string | Date;
  fechaHoraFin: string | Date;
  precioSnapshot: string | number;
  duracionSnapshotMinutos: number;
  estado: string;
  pagoId: string | null;
  pagoMontoAbono: string | number | null;
  pagoSaldoPendiente: string | number | null;
  pagoMedioPago: string | null;
  pagoEstado: string | null;
}

export interface FilaPeluqueroAdmin {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  especialidad: string | null;
  fotoUrl: string | null;
  activo: boolean;
}

export interface FilaExcepcionAdmin {
  id: string;
  peluqueroId: string | null;
  fecha: string | Date;
  tipo: string;
  horaInicio: string | null;
  horaFin: string | null;
  motivo: string | null;
}

export interface FilaHorarioLaboralAdmin {
  peluqueroId: string;
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
}

@Injectable()
export class AdminCalendarioRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Obtiene todas las reservas de todos los peluqueros dentro del rango especificado (F-36, T-063).
   */
  async listarReservasRango(
    inicio: Date,
    fin: Date,
    peluqueroId?: string | null,
  ): Promise<FilaReservaCalendarioAdmin[]> {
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
        'r.servicio_id as servicioId',
        's.nombre as servicioNombre',
        'r.fecha_hora_inicio as fechaHoraInicio',
        'r.fecha_hora_fin as fechaHoraFin',
        'r.precio_snapshot as precioSnapshot',
        'r.duracion_snapshot_minutos as duracionSnapshotMinutos',
        'r.estado',
        'p.id as pagoId',
        'p.monto_abono as pagoMontoAbono',
        'p.saldo_pendiente as pagoSaldoPendiente',
        'p.medio_pago as pagoMedioPago',
        'p.estado as pagoEstado',
      ])
      .where('r.fecha_hora_inicio', '>=', inicio)
      .where('r.fecha_hora_inicio', '<=', fin);

    if (barberiaId) {
      query = query.where('r.barberia_id', '=', barberiaId);
    }

    if (peluqueroId) {
      query = query.where('r.peluquero_id', '=', peluqueroId);
    }

    return await query.orderBy('r.fecha_hora_inicio', 'asc').execute();
  }

  /**
   * Obtiene la lista de todos los peluqueros (con perfil) para renderizar las columnas del calendario.
   */
  async listarPeluqueros(): Promise<FilaPeluqueroAdmin[]> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios as u')
      .leftJoin('perfiles_peluquero as p', 'p.usuario_id', 'u.id')
      .select([
        'u.id',
        'u.nombre',
        'u.email',
        'u.telefono',
        'p.especialidad',
        'p.foto_url as fotoUrl',
        'u.activo',
      ])
      .where('u.rol', '=', 'PELUQUERO');
    if (barberiaId) {
      query = query.where('u.barberia_id', '=', barberiaId);
    }
    const filas = await query
      .orderBy('u.activo', 'desc')
      .orderBy('u.nombre', 'asc')
      .execute();

    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      email: f.email,
      telefono: f.telefono,
      especialidad: f.especialidad,
      fotoUrl: f.fotoUrl,
      activo: f.activo,
    }));
  }

  /**
   * Obtiene las excepciones de horario (feriados del local y de peluqueros) en el rango de fechas.
   */
  async listarExcepcionesRango(
    fechaInicioStr: string,
    fechaFinStr: string,
  ): Promise<FilaExcepcionAdmin[]> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('excepciones_horario as e')
      .select([
        'e.id',
        'e.peluquero_id as peluqueroId',
        'e.fecha',
        'e.tipo',
        'e.hora_inicio as horaInicio',
        'e.hora_fin as horaFin',
        'e.motivo',
      ])
      .where(sql<string>`e.fecha::text`, '>=', fechaInicioStr)
      .where(sql<string>`e.fecha::text`, '<=', fechaFinStr);
    if (barberiaId) {
      query = query.where('e.barberia_id', '=', barberiaId);
    }
    const filas = await query.orderBy('e.fecha', 'asc').execute();

    return filas.map((f) => ({
      id: f.id,
      peluqueroId: f.peluqueroId,
      fecha: f.fecha,
      tipo: f.tipo,
      horaInicio: f.horaInicio,
      horaFin: f.horaFin,
      motivo: f.motivo,
    }));
  }

  /**
   * Obtiene todos los bloques de horario laboral semanal para sombrear la disponibilidad.
   */
  async listarHorariosLaborales(): Promise<FilaHorarioLaboralAdmin[]> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('horarios_laborales as h')
      .select([
        'h.peluquero_id as peluqueroId',
        'h.dia_semana as diaSemana',
        'h.hora_inicio as horaInicio',
        'h.hora_fin as horaFin',
      ]);
    if (barberiaId) {
      query = query.where('h.barberia_id', '=', barberiaId);
    }
    const filas = await query
      .orderBy('h.dia_semana', 'asc')
      .orderBy('h.hora_inicio', 'asc')
      .execute();

    return filas.map((f) => ({
      peluqueroId: f.peluqueroId,
      diaSemana: f.diaSemana,
      horaInicio: f.horaInicio,
      horaFin: f.horaFin,
    }));
  }
}
