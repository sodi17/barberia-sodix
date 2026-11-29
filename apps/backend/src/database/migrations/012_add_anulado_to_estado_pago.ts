import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // Agrega 'ANULADO' al enum estado_pago si aún no existe
  await sql`
    ALTER TYPE estado_pago ADD VALUE IF NOT EXISTS 'ANULADO';
  `.execute(db);
}

export async function down(_db: Kysely<unknown>): Promise<void> {
  // En PostgreSQL no es trivial remover un valor de un enum sin recrearlo,
  // pero el valor 'ANULADO' no causará conflicto en rollbacks estándar.
}
