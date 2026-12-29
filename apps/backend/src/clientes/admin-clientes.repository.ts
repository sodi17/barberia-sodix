import { Inject, Injectable } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

export interface FilaClienteAdmin {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  rol: string;
  activo: boolean;
  createdAt: string | Date;
  totalReservas: string | number;
}

export interface FiltrosClientesAdmin {
  busqueda?: string;
  estado?: 'TODOS' | 'ACTIVOS' | 'INACTIVOS';
  orden?: 'ASC' | 'DESC';
  limite?: number;
  offset?: number;
}

@Injectable()
export class AdminClientesRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Lista los usuarios con rol='CLIENTE' aplicando búsqueda, filtros de estado y paginación.
   */
  async listarClientes(filtros: FiltrosClientesAdmin): Promise<FilaClienteAdmin[]> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios as u')
      .leftJoin('reservas as r', 'r.cliente_id', 'u.id')
      .select([
        'u.id',
        'u.nombre',
        'u.email',
        'u.telefono',
        'u.rol',
        'u.activo',
        'u.created_at as createdAt',
        sql<number>`count(r.id)::int`.as('totalReservas'),
      ])
      .where('u.rol', '=', 'CLIENTE')
      .groupBy([
        'u.id',
        'u.nombre',
        'u.email',
        'u.telefono',
        'u.rol',
        'u.activo',
        'u.created_at',
      ]);

    if (barberiaId) {
      query = query.where('u.barberia_id', '=', barberiaId);
    }

    // Filtro por término de búsqueda (nombre, email, teléfono)
    if (filtros.busqueda && filtros.busqueda.trim()) {
      const termino = `%${filtros.busqueda.trim()}%`;
      query = query.where((eb) =>
        eb.or([
          eb('u.nombre', 'ilike', termino),
          eb('u.email', 'ilike', termino),
          eb('u.telefono', 'ilike', termino),
        ]),
      );
    }

    // Filtro por estado activo/inactivo
    if (filtros.estado === 'ACTIVOS') {
      query = query.where('u.activo', '=', true);
    } else if (filtros.estado === 'INACTIVOS') {
      query = query.where('u.activo', '=', false);
    }

    const direccion = filtros.orden === 'ASC' ? 'asc' : 'desc';
    query = query.orderBy('u.created_at', direccion);

    if (filtros.limite) {
      query = query.limit(filtros.limite);
    }
    if (filtros.offset) {
      query = query.offset(filtros.offset);
    }

    return await query.execute();
  }

  /**
   * Cuenta el total de clientes que coinciden con los filtros aplicados.
   */
  async contarClientes(filtros: FiltrosClientesAdmin): Promise<number> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios as u')
      .select(sql<number>`count(u.id)::int`.as('total'))
      .where('u.rol', '=', 'CLIENTE');
    if (barberiaId) {
      query = query.where('u.barberia_id', '=', barberiaId);
    }

    if (filtros.busqueda && filtros.busqueda.trim()) {
      const termino = `%${filtros.busqueda.trim()}%`;
      query = query.where((eb) =>
        eb.or([
          eb('u.nombre', 'ilike', termino),
          eb('u.email', 'ilike', termino),
          eb('u.telefono', 'ilike', termino),
        ]),
      );
    }

    if (filtros.estado === 'ACTIVOS') {
      query = query.where('u.activo', '=', true);
    } else if (filtros.estado === 'INACTIVOS') {
      query = query.where('u.activo', '=', false);
    }

    const res = await query.executeTakeFirst();
    return Number(res?.total || 0);
  }

  /**
   * Obtiene el resumen global de métricas de clientes (total, activos, inactivos).
   */
  async obtenerResumenGlobal(): Promise<{ total: number; activos: number; inactivos: number }> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios')
      .select([
        sql<number>`count(id)::int`.as('total'),
        sql<number>`count(case when activo = true then 1 end)::int`.as('activos'),
        sql<number>`count(case when activo = false then 1 end)::int`.as('inactivos'),
      ])
      .where('rol', '=', 'CLIENTE');
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    const res = await query.executeTakeFirst();

    return {
      total: Number(res?.total || 0),
      activos: Number(res?.activos || 0),
      inactivos: Number(res?.inactivos || 0),
    };
  }

  /**
   * Busca un cliente por su ID validando que pertenezca al rol 'CLIENTE'.
   */
  async buscarClientePorId(id: string): Promise<FilaClienteAdmin | null> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios as u')
      .leftJoin('reservas as r', 'r.cliente_id', 'u.id')
      .select([
        'u.id',
        'u.nombre',
        'u.email',
        'u.telefono',
        'u.rol',
        'u.activo',
        'u.created_at as createdAt',
        sql<number>`count(r.id)::int`.as('totalReservas'),
      ])
      .where('u.id', '=', id)
      .where('u.rol', '=', 'CLIENTE');
    if (barberiaId) {
      query = query.where('u.barberia_id', '=', barberiaId);
    }
    const fila = await query
      .groupBy([
        'u.id',
        'u.nombre',
        'u.email',
        'u.telefono',
        'u.rol',
        'u.activo',
        'u.created_at',
      ])
      .executeTakeFirst();

    return fila || null;
  }

  /**
   * Actualiza el estado activo de un cliente (baja lógica o reactivación).
   */
  async cambiarEstadoActivo(id: string, activo: boolean): Promise<FilaClienteAdmin | null> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .updateTable('usuarios')
      .set({
        activo,
      })
      .where('id', '=', id)
      .where('rol', '=', 'CLIENTE');
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    await query.execute();

    return await this.buscarClientePorId(id);
  }
}
