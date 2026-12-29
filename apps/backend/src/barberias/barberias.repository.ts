import { Inject, Injectable } from '@nestjs/common';
import { Kysely, sql, type Selectable } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import type { BarberiasTable, Database } from '../database/schema';

export interface BarberiaConStats extends Selectable<BarberiasTable> {
  totalUsuarios: number;
  totalBarberos: number;
  totalReservas: number;
}

@Injectable()
export class BarberiasRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  async buscarPorSlug(slug: string): Promise<Selectable<BarberiasTable> | undefined> {
    return await this.db
      .selectFrom('barberias')
      .selectAll()
      .where('slug', '=', slug.toLowerCase())
      .executeTakeFirst();
  }

  async buscarPorId(id: string): Promise<Selectable<BarberiasTable> | undefined> {
    return await this.db
      .selectFrom('barberias')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async buscarSodixDefault(): Promise<Selectable<BarberiasTable> | undefined> {
    return await this.buscarPorSlug('sodix');
  }

  async actualizarIdentidad(
    id: string,
    datos: {
      nombre?: string;
      logo_url?: string | null;
      color_acento?: string;
      email_contacto?: string | null;
      telefono?: string | null;
      direccion?: string | null;
    },
  ): Promise<Selectable<BarberiasTable> | undefined> {
    if (Object.keys(datos).length === 0) {
      return await this.buscarPorId(id);
    }
    return await this.db
      .updateTable('barberias')
      .set(datos)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async actualizarCredencialesCulqi(
    id: string,
    datos: {
      culqi_public_key?: string | null;
      culqi_secret_key_enc?: string | null;
      culqi_webhook_secret_enc?: string | null;
      culqi_webhook_username?: string | null;
      culqi_webhook_password_enc?: string | null;
    },
  ): Promise<Selectable<BarberiasTable> | undefined> {
    if (Object.keys(datos).length === 0) {
      return await this.buscarPorId(id);
    }
    return await this.db
      .updateTable('barberias')
      .set(datos)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async actualizarCredencialesSmtp(
    id: string,
    datos: {
      smtp_host?: string | null;
      smtp_port?: number | null;
      smtp_secure?: boolean | null;
      smtp_user?: string | null;
      smtp_pass_enc?: string | null;
      brevo_api_key_enc?: string | null;
      email_from?: string | null;
      plantilla_email?: string;
    },
  ): Promise<Selectable<BarberiasTable> | undefined> {
    if (Object.keys(datos).length === 0) {
      return await this.buscarPorId(id);
    }
    return await this.db
      .updateTable('barberias')
      .set(datos)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async actualizarEstado(
    id: string,
    activa: boolean,
  ): Promise<Selectable<BarberiasTable> | undefined> {
    return await this.db
      .updateTable('barberias')
      .set({ activa })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async listarTodasConStats(): Promise<BarberiaConStats[]> {
    const filas = await this.db
      .selectFrom('barberias as b')
      .selectAll('b')
      .select([
        sql<number>`(SELECT COUNT(*)::int FROM usuarios u WHERE u.barberia_id = b.id)`.as(
          'totalUsuarios',
        ),
        sql<number>`(SELECT COUNT(*)::int FROM usuarios u WHERE u.barberia_id = b.id AND u.rol = 'PELUQUERO')`.as(
          'totalBarberos',
        ),
        sql<number>`(SELECT COUNT(*)::int FROM reservas r WHERE r.barberia_id = b.id)`.as(
          'totalReservas',
        ),
      ])
      .orderBy('b.created_at', 'asc')
      .execute();

    return filas.map((f) => ({
      ...f,
      totalUsuarios: Number(f.totalUsuarios || 0),
      totalBarberos: Number(f.totalBarberos || 0),
      totalReservas: Number(f.totalReservas || 0),
    }));
  }

  async crearConAdminYConfig(params: {
    nombre: string;
    slug: string;
    emailContacto: string | null;
    telefono: string | null;
    direccion: string | null;
    colorAcento: string;
    adminNombre: string;
    adminEmail: string;
    adminTelefono: string;
    adminPasswordHash: string;
  }): Promise<Selectable<BarberiasTable>> {
    return await this.db.transaction().execute(async (trx) => {
      const barberia = await trx
        .insertInto('barberias')
        .values({
          slug: params.slug.toLowerCase(),
          nombre: params.nombre,
          email_contacto: params.emailContacto,
          telefono: params.telefono,
          direccion: params.direccion,
          color_acento: params.colorAcento,
          activa: true,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      await trx
        .insertInto('usuarios')
        .values({
          barberia_id: barberia.id,
          nombre: params.adminNombre,
          email: params.adminEmail,
          telefono: params.adminTelefono,
          password_hash: params.adminPasswordHash,
          rol: 'ADMINISTRADOR',
          activo: true,
        })
        .execute();

      const defaults: Array<[string, string]> = [
        ['tipo_abono', 'PORCENTAJE'],
        ['porcentaje_abono', '100'],
        ['monto_fijo_abono', '0.00'],
        ['anticipacion_minima_horas', '1'],
        ['horizonte_maximo_dias', '60'],
        ['limite_cancelacion_horas', '2'],
        ['ventana_reserva_temporal_minutos', '10'],
        ['permitir_pago_en_local_reserva_manual', 'true'],
        ['accion_cancelacion_tardia', 'BLOQUEAR'],
        ['tipo_penalizacion_cancelacion', 'PORCENTAJE'],
        ['porcentaje_penalizacion_cancelacion', '50'],
        ['monto_fijo_penalizacion_cancelacion', '15.00'],
        ['tipo_comision_barbero', 'PORCENTAJE'],
        ['porcentaje_comision_barbero', '0'],
        ['monto_fijo_comision_barbero', '0.00'],
      ];

      await trx
        .insertInto('configuracion')
        .values(
          defaults.map(([clave, valor]) => ({
            barberia_id: barberia.id,
            clave,
            valor,
          })),
        )
        .execute();

      return barberia;
    });
  }
}
