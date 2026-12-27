import { Inject, Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

@Injectable()
export class ConfiguracionRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Obtiene el valor textual de una clave de configuración.
   */
  async obtenerValor(clave: string): Promise<string | undefined> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('configuracion')
      .select('valor')
      .where('clave', '=', clave);
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    const row = await query.executeTakeFirst();

    return row?.valor;
  }

  /**
   * Obtiene todos los pares clave-valor de configuración.
   */
  async obtenerTodas(): Promise<Record<string, string>> {
    const barberiaId = getCurrentBarberiaId();
    let query = this.db
      .selectFrom('configuracion')
      .select(['clave', 'valor']);
    if (barberiaId) query = query.where('barberia_id', '=', barberiaId);
    const rows = await query.execute();

    const mapa: Record<string, string> = {};
    for (const r of rows) {
      mapa[r.clave] = r.valor;
    }
    return mapa;
  }

  /**
   * Actualiza o inserta un valor de configuración.
   */
  async actualizarValor(clave: string, valor: string): Promise<void> {
    const barberiaId = getCurrentBarberiaId();
    if (barberiaId) {
      await this.db
        .insertInto('configuracion')
        .values({ barberia_id: barberiaId, clave, valor })
        .onConflict((oc) =>
          oc.columns(['barberia_id', 'clave']).doUpdateSet({ valor }),
        )
        .execute();
      return;
    }

    await this.db
      .insertInto('configuracion')
      .values({ clave, valor })
      .onConflict((oc) => oc.column('clave').doUpdateSet({ valor }))
      .execute();
  }

  /**
   * Actualiza múltiples valores de configuración de forma atómica.
   */
  async actualizarValores(valores: Record<string, string>): Promise<void> {
    const entradas = Object.entries(valores);
    if (entradas.length === 0) return;

    for (const [clave, valor] of entradas) {
      await this.actualizarValor(clave, valor);
    }
  }
}
