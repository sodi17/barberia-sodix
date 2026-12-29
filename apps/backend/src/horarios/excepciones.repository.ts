import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database, TipoExcepcion } from '../database/schema';

export interface FiltrosExcepciones {
  peluqueroId?: string | null;
  desde?: string;
  hasta?: string;
}

export interface InsertExcepcionData {
  peluquero_id: string | null;
  fecha: string;
  tipo: TipoExcepcion;
  hora_inicio: string | null;
  hora_fin: string | null;
  motivo: string | null;
}

@Injectable()
export class ExcepcionesRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Obtiene la lista de excepciones con información del peluquero si aplica (T-062, F-33).
   */
  async obtenerTodas(filtros?: FiltrosExcepciones) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('excepciones_horario')
      .leftJoin('usuarios', 'usuarios.id', 'excepciones_horario.peluquero_id')
      .select([
        'excepciones_horario.id',
        'excepciones_horario.peluquero_id',
        'excepciones_horario.fecha',
        'excepciones_horario.tipo',
        'excepciones_horario.hora_inicio',
        'excepciones_horario.hora_fin',
        'excepciones_horario.motivo',
        'usuarios.nombre as peluquero_nombre',
        'usuarios.email as peluquero_email',
      ]);

    if (barberiaId) {
      query = query.where('excepciones_horario.barberia_id', '=', barberiaId);
    }

    if (filtros?.peluqueroId !== undefined) {
      if (filtros.peluqueroId === null || filtros.peluqueroId === 'GLOBAL') {
        query = query.where('excepciones_horario.peluquero_id', 'is', null);
      } else {
        query = query.where('excepciones_horario.peluquero_id', '=', filtros.peluqueroId);
      }
    }

    if (filtros?.desde) {
      query = query.where('excepciones_horario.fecha', '>=', filtros.desde as any);
    }

    if (filtros?.hasta) {
      query = query.where('excepciones_horario.fecha', '<=', filtros.hasta as any);
    }

    return await query
      .orderBy('excepciones_horario.fecha', 'desc')
      .orderBy('excepciones_horario.hora_inicio', 'asc')
      .execute();
  }

  /**
   * Inserta una o varias excepciones en excepciones_horario (T-062, F-33).
   */
  async crearBatch(filas: InsertExcepcionData[]) {
    if (filas.length === 0) return [];
    const barberiaId = getCurrentBarberiaId();
    const conTenant = barberiaId
      ? filas.map((f) => ({ ...f, barberia_id: barberiaId }))
      : filas;
    return await this.db
      .insertInto('excepciones_horario')
      .values(conTenant as any)
      .returningAll()
      .execute();
  }

  /**
   * Obtiene una excepción por su UUID (T-062, F-33).
   */
  async obtenerPorId(id: string) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('excepciones_horario')
      .leftJoin('usuarios', 'usuarios.id', 'excepciones_horario.peluquero_id')
      .select([
        'excepciones_horario.id',
        'excepciones_horario.peluquero_id',
        'excepciones_horario.fecha',
        'excepciones_horario.tipo',
        'excepciones_horario.hora_inicio',
        'excepciones_horario.hora_fin',
        'excepciones_horario.motivo',
        'usuarios.nombre as peluquero_nombre',
        'usuarios.email as peluquero_email',
      ])
      .where('excepciones_horario.id', '=', id);
    if (barberiaId) {
      query = query.where('excepciones_horario.barberia_id', '=', barberiaId);
    }
    return await query.executeTakeFirst();
  }

  /**
   * Elimina una excepción por su UUID (T-062, F-33).
   */
  async eliminar(id: string) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .deleteFrom('excepciones_horario')
      .where('id', '=', id);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    return await query.returningAll().executeTakeFirst();
  }
}
