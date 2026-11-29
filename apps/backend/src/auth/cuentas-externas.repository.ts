import { Inject, Injectable } from '@nestjs/common';
import type { Kysely, Transaction } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import type { Database } from '../database/schema';

export interface CrearCuentaExternaDatos {
  usuario_id: string;
  proveedor: string;
  id_externo: string;
}

@Injectable()
export class CuentasExternasRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  async buscarPorProveedorYIdExterno(proveedor: string, idExterno: string) {
    return this.db
      .selectFrom('cuentas_externas')
      .selectAll()
      .where('proveedor', '=', proveedor)
      .where('id_externo', '=', idExterno)
      .executeTakeFirst();
  }

  async crear(datos: CrearCuentaExternaDatos, trx?: Transaction<Database>) {
    const executor = trx || this.db;
    return executor
      .insertInto('cuentas_externas')
      .values({
        usuario_id: datos.usuario_id,
        proveedor: datos.proveedor,
        id_externo: datos.id_externo,
      })
      .returning(['id', 'usuario_id', 'proveedor', 'id_externo', 'created_at'])
      .executeTakeFirstOrThrow();
  }
}
