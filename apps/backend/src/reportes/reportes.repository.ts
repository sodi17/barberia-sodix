import { Injectable, Inject } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';
import type {
  AgrupacionPeriodo,
  ItemCitasPorPeriodoDto,
} from '@barberia-sodix/shared';

export interface FilaServicioMasSolicitado {
  servicioId: string;
  servicioNombre: string;
  totalReservas: number;
  ingresosEstimados: number;
  duracionTotalMinutos: number;
}

@Injectable()
export class ReportesRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Agrupa y cuenta las reservas en un período según la granularidad deseada (F-37, T-070).
   * Solo incluye reservas que se consolidaron o cancelaron formalmente (excluye PENDIENTE_PAGO).
   */
  async obtenerCitasPorPeriodo(
    desde: Date,
    hasta: Date,
    agrupacion: AgrupacionPeriodo = 'dia',
  ): Promise<ItemCitasPorPeriodoDto[]> {
    let formatoPeriodoSql = sql<string>`TO_CHAR(fecha_hora_inicio AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;

    if (agrupacion === 'semana') {
      formatoPeriodoSql = sql<string>`TO_CHAR(DATE_TRUNC('week', fecha_hora_inicio AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`;
    } else if (agrupacion === 'mes') {
      formatoPeriodoSql = sql<string>`TO_CHAR(fecha_hora_inicio AT TIME ZONE 'UTC', 'YYYY-MM')`;
    }

    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas')
      .select([
        formatoPeriodoSql.as('periodo'),
        sql<number>`COUNT(*)::int`.as('total'),
        sql<number>`COUNT(CASE WHEN estado = 'CONFIRMADA' THEN 1 END)::int`.as('confirmadas'),
        sql<number>`COUNT(CASE WHEN estado = 'COMPLETADA' THEN 1 END)::int`.as('completadas'),
        sql<number>`COUNT(CASE WHEN estado = 'CANCELADA' THEN 1 END)::int`.as('canceladas'),
        sql<number>`COUNT(CASE WHEN estado = 'NO_SHOW' THEN 1 END)::int`.as('no_show'),
      ])
      .where('fecha_hora_inicio', '>=', desde)
      .where('fecha_hora_inicio', '<=', hasta)
      .where('estado', 'in', ['CONFIRMADA', 'COMPLETADA', 'CANCELADA', 'NO_SHOW']);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    const resultados = await query
      .groupBy(sql`1`)
      .orderBy(sql`1`, 'asc')
      .execute();

    return resultados.map((r) => ({
      periodo: r.periodo,
      total: Number(r.total || 0),
      confirmadas: Number(r.confirmadas || 0),
      completadas: Number(r.completadas || 0),
      canceladas: Number(r.canceladas || 0),
      noShow: Number((r as any).no_show || 0),
    }));
  }

  /**
   * Obtiene los servicios más solicitados ordenados de mayor a menor demanda (F-37, T-070).
   * Considera reservas consolidadas en agenda ('CONFIRMADA', 'COMPLETADA', 'NO_SHOW').
   */
  async obtenerServiciosMasSolicitados(
    desde: Date,
    hasta: Date,
    limite: number = 10,
  ): Promise<FilaServicioMasSolicitado[]> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas as r')
      .leftJoin('servicios as s', 's.id', 'r.servicio_id')
      .select([
        'r.servicio_id as servicioId',
        sql<string>`COALESCE(s.nombre, 'Servicio Eliminado')`.as('servicioNombre'),
        sql<number>`COUNT(r.id)::int`.as('totalReservas'),
        sql<number>`COALESCE(SUM(r.precio_snapshot::numeric), 0)::float`.as('ingresosEstimados'),
        sql<number>`COALESCE(SUM(r.duracion_snapshot_minutos), 0)::int`.as('duracionTotalMinutos'),
      ])
      .where('r.fecha_hora_inicio', '>=', desde)
      .where('r.fecha_hora_inicio', '<=', hasta)
      .where('r.estado', 'in', ['CONFIRMADA', 'COMPLETADA', 'NO_SHOW']);
    if (barberiaId) {
      query = query.where('r.barberia_id', '=', barberiaId);
    }
    const resultados = await query
      .groupBy(['r.servicio_id', 's.nombre'])
      .orderBy(sql`COUNT(r.id)`, 'desc')
      .orderBy(sql`COALESCE(SUM(r.precio_snapshot::numeric), 0)`, 'desc')
      .limit(limite)
      .execute();

    return resultados.map((r) => ({
      servicioId: r.servicioId,
      servicioNombre: r.servicioNombre,
      totalReservas: Number(r.totalReservas || 0),
      ingresosEstimados: Number(r.ingresosEstimados || 0),
      duracionTotalMinutos: Number(r.duracionTotalMinutos || 0),
    }));
  }

  /**
   * Cuenta el total global de reservas consolidadas en el rango (para cálculo de porcentajes).
   */
  async contarTotalReservasConsolidadas(desde: Date, hasta: Date): Promise<number> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas')
      .select(sql<number>`COUNT(*)::int`.as('total'))
      .where('fecha_hora_inicio', '>=', desde)
      .where('fecha_hora_inicio', '<=', hasta)
      .where('estado', 'in', ['CONFIRMADA', 'COMPLETADA', 'NO_SHOW']);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    const res = await query.executeTakeFirst();

    return Number(res?.total || 0);
  }

  /**
   * Obtiene el desglose de estados para el cálculo de la tasa de No-Show (F-37, T-071).
   */
  async obtenerMetricasNoShow(desde: Date, hasta: Date) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas')
      .select([
        sql<number>`COUNT(CASE WHEN estado = 'NO_SHOW' THEN 1 END)::int`.as('no_show'),
        sql<number>`COUNT(CASE WHEN estado = 'COMPLETADA' THEN 1 END)::int`.as('completadas'),
        sql<number>`COUNT(CASE WHEN estado = 'CONFIRMADA' THEN 1 END)::int`.as('confirmadas'),
      ])
      .where('fecha_hora_inicio', '>=', desde)
      .where('fecha_hora_inicio', '<=', hasta);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    const res = await query.executeTakeFirst();

    const noShow = Number((res as any)?.no_show || 0);
    const completadas = Number(res?.completadas || 0);
    const confirmadas = Number(res?.confirmadas || 0);
    const totalEsperadas = noShow + completadas + confirmadas;

    return {
      noShow,
      completadas,
      confirmadas,
      totalEsperadas,
    };
  }

  /**
   * Lista los peluqueros sobre los que se calculará la ocupación.
   */
  async listarPeluqueros(peluqueroId?: string) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios')
      .select(['id', 'nombre', 'email', 'activo'])
      .where('rol', '=', 'PELUQUERO');

    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }

    if (peluqueroId) {
      query = query.where('id', '=', peluqueroId);
    }

    return await query.orderBy('nombre', 'asc').execute();
  }

  /**
   * Obtiene los minutos ocupados y total de reservas por peluquero en el período (F-37, T-071).
   * Solo cuenta estados que reservaron tiempo en agenda ('CONFIRMADA', 'COMPLETADA', 'NO_SHOW').
   */
  async obtenerMinutosOcupadosPorPeluquero(desde: Date, hasta: Date, peluqueroId?: string) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas')
      .select([
        'peluquero_id as peluqueroId',
        sql<number>`COALESCE(SUM(duracion_snapshot_minutos), 0)::int`.as('minutosOcupados'),
        sql<number>`COUNT(id)::int`.as('totalReservas'),
      ])
      .where('fecha_hora_inicio', '>=', desde)
      .where('fecha_hora_inicio', '<=', hasta)
      .where('estado', 'in', ['CONFIRMADA', 'COMPLETADA', 'NO_SHOW']);

    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }

    if (peluqueroId) {
      query = query.where('peluquero_id', '=', peluqueroId);
    }

    const filas = await query.groupBy('peluquero_id').execute();

    return new Map<string, { minutosOcupados: number; totalReservas: number }>(
      filas.map((f) => [
        f.peluqueroId,
        {
          minutosOcupados: Number(f.minutosOcupados || 0),
          totalReservas: Number(f.totalReservas || 0),
        },
      ]),
    );
  }

  /**
   * Obtiene los bloques de horarios laborales semanales de los peluqueros.
   */
  async obtenerHorariosLaborales(peluqueroIds: string[]) {
    if (peluqueroIds.length === 0) return [];

    return await this.db
      .selectFrom('horarios_laborales')
      .selectAll()
      .where('peluquero_id', 'in', peluqueroIds)
      .execute();
  }

  /**
   * Obtiene las excepciones de horario en el rango de fechas (globales y específicas).
   */
  async obtenerExcepcionesRango(desdeDateStr: string, hastaDateStr: string, peluqueroIds: string[]) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('excepciones_horario')
      .selectAll()
      .where('fecha', '>=', desdeDateStr as any)
      .where('fecha', '<=', hastaDateStr as any);

    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }

    if (peluqueroIds.length > 0) {
      query = query.where((eb) =>
        eb.or([
          eb('peluquero_id', 'is', null),
          eb('peluquero_id', 'in', peluqueroIds),
        ]),
      );
    } else {
      query = query.where('peluquero_id', 'is', null);
    }

    return await query.execute();
  }

  /**
   * Obtiene citas completadas/confirmadas e ingresos generados por peluquero en el período.
   */
  async obtenerProduccionPorPeluquero(desde: Date, hasta: Date) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('reservas')
      .select([
        'peluquero_id as peluqueroId',
        sql<number>`COUNT(CASE WHEN estado = 'COMPLETADA' THEN 1 END)::int`.as('citasCompletadas'),
        sql<number>`COUNT(CASE WHEN estado = 'CONFIRMADA' THEN 1 END)::int`.as('citasConfirmadas'),
        sql<number>`COALESCE(SUM(precio_snapshot::numeric), 0)::float`.as('ingresosGenerados'),
      ])
      .where('fecha_hora_inicio', '>=', desde)
      .where('fecha_hora_inicio', '<=', hasta)
      .where('estado', 'in', ['COMPLETADA', 'CONFIRMADA']);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    const filas = await query.groupBy('peluquero_id').execute();

    return new Map<
      string,
      { citasCompletadas: number; citasConfirmadas: number; ingresosGenerados: number }
    >(
      filas.map((f) => [
        f.peluqueroId,
        {
          citasCompletadas: Number(f.citasCompletadas || 0),
          citasConfirmadas: Number(f.citasConfirmadas || 0),
          ingresosGenerados: Number(f.ingresosGenerados || 0),
        },
      ]),
    );
  }
}
