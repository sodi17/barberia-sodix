import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE reservas ADD COLUMN IF NOT EXISTS reprogramada_at TIMESTAMPTZ NULL;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE reservas DROP COLUMN IF EXISTS reprogramada_at;
  `.execute(db);
}
