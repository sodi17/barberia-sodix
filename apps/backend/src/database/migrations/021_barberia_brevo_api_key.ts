import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE barberias
      ADD COLUMN IF NOT EXISTS brevo_api_key_enc TEXT;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE barberias
      DROP COLUMN IF EXISTS brevo_api_key_enc;
  `.execute(db);
}
