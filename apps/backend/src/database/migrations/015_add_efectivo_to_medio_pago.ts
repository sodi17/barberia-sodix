import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // Agrega 'EFECTIVO' al enum medio_pago si aún no existe
  await sql`
    ALTER TYPE medio_pago ADD VALUE IF NOT EXISTS 'EFECTIVO';
  `.execute(db);
}

export async function down(_db: Kysely<unknown>): Promise<void> {
  // En PostgreSQL no es trivial remover un valor de un enum sin recrearlo,
  // pero el valor 'EFECTIVO' no causará conflicto en rollbacks estándar.
}
