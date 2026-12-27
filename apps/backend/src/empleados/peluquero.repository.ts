import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

@Injectable()
export class PeluqueroRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  async obtenerPeluquerosActivos() {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios')
      .leftJoin(
        'perfiles_peluquero',
        'perfiles_peluquero.usuario_id',
        'usuarios.id',
      )
      .select([
        'usuarios.id',
        'usuarios.nombre',
        'perfiles_peluquero.especialidad',
        'perfiles_peluquero.bio',
        'perfiles_peluquero.foto_url',
      ])
      .where('usuarios.rol', '=', 'PELUQUERO')
      .where('usuarios.activo', '=', true);
    if (barberiaId) query = query.where('usuarios.barberia_id', '=', barberiaId);
    return query.orderBy('usuarios.nombre', 'asc').execute();
  }

  /**
   * Obtiene todos los peluqueros (activos e inactivos) para el panel de administración (T-059, F-31).
   */
  async obtenerTodosLosPeluqueros() {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('usuarios')
      .leftJoin(
        'perfiles_peluquero',
        'perfiles_peluquero.usuario_id',
        'usuarios.id',
      )
      .select([
        'usuarios.id',
        'usuarios.nombre',
        'usuarios.email',
        'usuarios.telefono',
        'usuarios.rol',
        'usuarios.activo',
        'usuarios.created_at',
        'perfiles_peluquero.especialidad',
        'perfiles_peluquero.bio',
        'perfiles_peluquero.foto_url',
      ])
      .where('usuarios.rol', '=', 'PELUQUERO');
    if (barberiaId) query = query.where('usuarios.barberia_id', '=', barberiaId);
    return query.orderBy('usuarios.nombre', 'asc').execute();
  }

  /**
   * Crea un nuevo peluquero (usuario rol=PELUQUERO + perfil) dentro de una transacción atómica (T-059, F-31).
   */
  async crearPeluquero(data: {
    nombre: string;
    email: string;
    telefono?: string | null;
    passwordHash: string;
    especialidad?: string | null;
    bio?: string | null;
    fotoUrl?: string | null;
    activo?: boolean;
  }) {
    return this.db.transaction().execute(async (trx) => {
      // 1. Crear usuario con rol PELUQUERO fijo
      const barberiaId = getCurrentBarberiaId();
      const nuevoUsuario = await trx
        .insertInto('usuarios')
        .values({
          ...(barberiaId ? { barberia_id: barberiaId } : {}),
          nombre: data.nombre.trim(),
          email: data.email.toLowerCase().trim(),
          telefono: data.telefono?.trim() || null,
          password_hash: data.passwordHash,
          rol: 'PELUQUERO',
          activo: data.activo !== undefined ? data.activo : true,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      // 2. Crear perfil de peluquero
      const nuevoPerfil = await trx
        .insertInto('perfiles_peluquero')
        .values({
          usuario_id: nuevoUsuario.id,
          especialidad: data.especialidad?.trim() || null,
          bio: data.bio?.trim() || null,
          foto_url: data.fotoUrl?.trim() || null,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      return {
        id: nuevoUsuario.id,
        nombre: nuevoUsuario.nombre,
        email: nuevoUsuario.email,
        telefono: nuevoUsuario.telefono,
        rol: nuevoUsuario.rol,
        activo: nuevoUsuario.activo,
        created_at: nuevoUsuario.created_at,
        especialidad: nuevoPerfil.especialidad,
        bio: nuevoPerfil.bio,
        foto_url: nuevoPerfil.foto_url,
      };
    });
  }

  /**
   * Obtiene un peluquero por su UUID (T-060, F-31).
   */
  async obtenerPorId(id: string) {
    return this.db
      .selectFrom('usuarios')
      .leftJoin(
        'perfiles_peluquero',
        'perfiles_peluquero.usuario_id',
        'usuarios.id',
      )
      .select([
        'usuarios.id',
        'usuarios.nombre',
        'usuarios.email',
        'usuarios.telefono',
        'usuarios.rol',
        'usuarios.activo',
        'usuarios.created_at',
        'perfiles_peluquero.especialidad',
        'perfiles_peluquero.bio',
        'perfiles_peluquero.foto_url',
      ])
      .where('usuarios.id', '=', id)
      .where('usuarios.rol', '=', 'PELUQUERO')
      .executeTakeFirst();
  }

  /**
   * Actualiza los datos de un peluquero (usuario y perfil) de forma atómica (T-060, F-31).
   */
  async actualizarPeluquero(
    id: string,
    data: {
      nombre?: string;
      email?: string;
      telefono?: string | null;
      passwordHash?: string;
      especialidad?: string | null;
      bio?: string | null;
      fotoUrl?: string | null;
      activo?: boolean;
    },
  ) {
    return this.db.transaction().execute(async (trx) => {
      // 1. Actualizar tabla usuarios si se proporcionan campos
      const userUpdate: Record<string, any> = {};
      if (data.nombre !== undefined) userUpdate.nombre = data.nombre.trim();
      if (data.email !== undefined) userUpdate.email = data.email.toLowerCase().trim();
      if (data.telefono !== undefined) userUpdate.telefono = data.telefono?.trim() || null;
      if (data.passwordHash !== undefined) userUpdate.password_hash = data.passwordHash;
      if (data.activo !== undefined) userUpdate.activo = data.activo;

      let usuarioActualizado;
      if (Object.keys(userUpdate).length > 0) {
        usuarioActualizado = await trx
          .updateTable('usuarios')
          .set(userUpdate)
          .where('id', '=', id)
          .where('rol', '=', 'PELUQUERO')
          .returningAll()
          .executeTakeFirst();
      } else {
        usuarioActualizado = await trx
          .selectFrom('usuarios')
          .selectAll()
          .where('id', '=', id)
          .where('rol', '=', 'PELUQUERO')
          .executeTakeFirst();
      }

      if (!usuarioActualizado) {
        return null;
      }

      // 2. Actualizar o insertar tabla perfiles_peluquero
      const perfilUpdate: Record<string, any> = {};
      if (data.especialidad !== undefined) perfilUpdate.especialidad = data.especialidad?.trim() || null;
      if (data.bio !== undefined) perfilUpdate.bio = data.bio?.trim() || null;
      if (data.fotoUrl !== undefined) perfilUpdate.foto_url = data.fotoUrl?.trim() || null;

      if (Object.keys(perfilUpdate).length > 0) {
        const perfilExistente = await trx
          .selectFrom('perfiles_peluquero')
          .select('usuario_id')
          .where('usuario_id', '=', id)
          .executeTakeFirst();

        if (perfilExistente) {
          await trx
            .updateTable('perfiles_peluquero')
            .set(perfilUpdate)
            .where('usuario_id', '=', id)
            .execute();
        } else {
          await trx
            .insertInto('perfiles_peluquero')
            .values({
              usuario_id: id,
              especialidad: data.especialidad?.trim() || null,
              bio: data.bio?.trim() || null,
              foto_url: data.fotoUrl?.trim() || null,
            })
            .execute();
        }
      }

      // 3. Retornar datos completos consolidados
      return await trx
        .selectFrom('usuarios')
        .leftJoin(
          'perfiles_peluquero',
          'perfiles_peluquero.usuario_id',
          'usuarios.id',
        )
        .select([
          'usuarios.id',
          'usuarios.nombre',
          'usuarios.email',
          'usuarios.telefono',
          'usuarios.rol',
          'usuarios.activo',
          'usuarios.created_at',
          'perfiles_peluquero.especialidad',
          'perfiles_peluquero.bio',
          'perfiles_peluquero.foto_url',
        ])
        .where('usuarios.id', '=', id)
        .executeTakeFirst();
    });
  }

  /**
   * Desactiva lógicamente un peluquero (activo = false, nunca DELETE físico) (T-060, RN-08).
   */
  async desactivarPeluquero(id: string) {
    return this.db
      .updateTable('usuarios')
      .set({
        activo: false,
      })
      .where('id', '=', id)
      .where('rol', '=', 'PELUQUERO')
      .returningAll()
      .executeTakeFirst();
  }

  /**
   * Obtiene los bloques de horario laboral semanal de un peluquero (T-061, F-32).
   */
  async obtenerHorariosLaborales(peluqueroId: string) {
    return this.db
      .selectFrom('horarios_laborales')
      .select(['id', 'dia_semana', 'hora_inicio', 'hora_fin'])
      .where('peluquero_id', '=', peluqueroId)
      .orderBy('dia_semana', 'asc')
      .orderBy('hora_inicio', 'asc')
      .execute();
  }

  /**
   * Reemplaza atómicamente el horario laboral semanal completo de un peluquero (T-061, F-32).
   * - Ejecutado dentro de una transacción Kysely (DELETE + batch INSERT).
   */
  async reemplazarHorariosLaborales(
    peluqueroId: string,
    bloques: Array<{
      dia_semana: number;
      hora_inicio: string;
      hora_fin: string;
    }>,
  ) {
    return this.db.transaction().execute(async (trx) => {
      // 1. Eliminar bloques previos del peluquero
      await trx
        .deleteFrom('horarios_laborales')
        .where('peluquero_id', '=', peluqueroId)
        .execute();

      // 2. Si hay nuevos bloques, insertarlos
      if (bloques.length > 0) {
        const barberiaId = getCurrentBarberiaId();
        const nuevosBloques = bloques.map((b) => ({
          ...(barberiaId ? { barberia_id: barberiaId } : {}),
          peluquero_id: peluqueroId,
          dia_semana: b.dia_semana,
          hora_inicio: b.hora_inicio,
          hora_fin: b.hora_fin,
        }));

        await trx
          .insertInto('horarios_laborales')
          .values(nuevosBloques)
          .execute();
      }

      // 3. Retornar los bloques actualizados
      return await trx
        .selectFrom('horarios_laborales')
        .select(['id', 'dia_semana', 'hora_inicio', 'hora_fin'])
        .where('peluquero_id', '=', peluqueroId)
        .orderBy('dia_semana', 'asc')
        .orderBy('hora_inicio', 'asc')
        .execute();
    });
  }
}

