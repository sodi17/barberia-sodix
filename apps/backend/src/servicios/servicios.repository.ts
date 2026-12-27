import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

@Injectable()
export class ServiciosRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  async obtenerServiciosActivos() {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('servicios')
      .selectAll()
      .where('activo', '=', true);
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    return query.orderBy('nombre', 'asc').execute();
  }

  /**
   * Obtiene todos los servicios (activos e inactivos) para el panel de administración (T-057, F-30).
   */
  async obtenerTodosLosServicios() {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('servicios')
      .selectAll();
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    return query.orderBy('nombre', 'asc').execute();
  }

  /**
   * Registra un nuevo servicio en la base de datos (T-057, F-30).
   */
  async crearServicio(data: {
    nombre: string;
    descripcion?: string | null;
    duracionMinutos: number;
    precio: string;
    activo?: boolean;
  }) {
    const barberiaId = getCurrentBarberiaId();
    return this.db
      .insertInto('servicios')
      .values({
        ...(barberiaId ? { barberia_id: barberiaId } : {}),
        nombre: data.nombre,
        descripcion: data.descripcion ?? null,
        duracion_minutos: data.duracionMinutos,
        precio: data.precio,
        activo: data.activo !== undefined ? data.activo : true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Obtiene un servicio por su UUID (T-058, F-30).
   */
  async obtenerPorId(id: string) {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('servicios')
      .selectAll()
      .where('id', '=', id);
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    return query.executeTakeFirst();
  }

  /**
   * Actualiza los datos de un servicio existente (T-058, F-30).
   */
  async actualizarServicio(
    id: string,
    data: {
      nombre?: string;
      descripcion?: string | null;
      duracionMinutos?: number;
      precio?: string;
      activo?: boolean;
    },
  ) {
    const updateValues: Record<string, any> = {};
    if (data.nombre !== undefined) updateValues.nombre = data.nombre;
    if (data.descripcion !== undefined) updateValues.descripcion = data.descripcion;
    if (data.duracionMinutos !== undefined) updateValues.duracion_minutos = data.duracionMinutos;
    if (data.precio !== undefined) updateValues.precio = data.precio;
    if (data.activo !== undefined) updateValues.activo = data.activo;

    return this.db
      .updateTable('servicios')
      .set(updateValues)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  /**
   * Desactiva lógicamente un servicio (activo = false, nunca DELETE físico) (T-058, RN-08).
   */
  async desactivarServicio(id: string) {
    return this.db
      .updateTable('servicios')
      .set({
        activo: false,
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }
}
