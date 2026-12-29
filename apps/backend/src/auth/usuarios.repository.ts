import { Inject, Injectable } from '@nestjs/common';
import type { Kysely, Transaction } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database, RolUsuario } from '../database/schema';

export interface CrearUsuarioDatos {
  nombre: string;
  email: string;
  telefono?: string | null;
  password_hash: string | null;
  rol: RolUsuario;
}

export interface ActualizarUsuarioDatos {
  nombre?: string;
  email?: string;
  telefono?: string | null;
  password_hash?: string;
}

@Injectable()
export class UsuariosRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  async crear(datos: CrearUsuarioDatos, trx?: Transaction<Database>) {
    const executor = trx || this.db;
    const barberiaId = getCurrentBarberiaId();
    return executor
      .insertInto('usuarios')
      .values({
        ...(barberiaId ? { barberia_id: barberiaId } : {}),
        nombre: datos.nombre,
        email: datos.email,
        telefono: datos.telefono ?? null,
        password_hash: datos.password_hash,
        rol: datos.rol,
      })
      .returning([
        'id',
        'nombre',
        'email',
        'telefono',
        'rol',
        'activo',
        'created_at',
        'updated_at',
      ])
      .executeTakeFirstOrThrow();
  }

  async buscarPorEmail(email: string, trx?: Transaction<Database>) {
    const executor = trx || this.db;
    const barberiaId = getCurrentBarberiaId();
    let query = executor
      .selectFrom('usuarios')
      .selectAll()
      .where('email', '=', email);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    return query.executeTakeFirst();
  }

  async buscarPorEmailGlobal(email: string, trx?: Transaction<Database>) {
    const executor = trx || this.db;
    return executor
      .selectFrom('usuarios')
      .selectAll()
      .where('email', '=', email)
      .orderBy('created_at', 'asc')
      .executeTakeFirst();
  }

  async buscarPorTelefono(telefono: string, trx?: Transaction<Database>) {
    const executor = trx || this.db;
    const barberiaId = getCurrentBarberiaId();
    let query = executor
      .selectFrom('usuarios')
      .selectAll()
      .where('telefono', '=', telefono);
    if (barberiaId) {
      query = query.where('barberia_id', '=', barberiaId);
    }
    return query.executeTakeFirst();
  }

  async buscarPorId(id: string, trx?: Transaction<Database>) {
    const executor = trx || this.db;
    return executor
      .selectFrom('usuarios')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async actualizarPerfil(id: string, datos: ActualizarUsuarioDatos, trx?: Transaction<Database>) {
    const executor = trx || this.db;
    const updateValues: Record<string, any> = {};
    if (datos.nombre !== undefined) updateValues.nombre = datos.nombre;
    if (datos.email !== undefined) updateValues.email = datos.email;
    if (datos.telefono !== undefined) updateValues.telefono = datos.telefono;
    if (datos.password_hash !== undefined) updateValues.password_hash = datos.password_hash;

    if (Object.keys(updateValues).length === 0) {
      return this.buscarPorId(id, trx);
    }

    return executor
      .updateTable('usuarios')
      .set(updateValues)
      .where('id', '=', id)
      .returning([
        'id',
        'nombre',
        'email',
        'telefono',
        'rol',
        'activo',
        'created_at',
        'updated_at',
      ])
      .executeTakeFirstOrThrow();
  }
}
