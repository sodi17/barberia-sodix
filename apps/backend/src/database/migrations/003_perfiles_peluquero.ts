import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE perfiles_peluquero (
      usuario_id     UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
      especialidad   VARCHAR(150),
      bio            TEXT,
      foto_url       TEXT
    );
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE IF EXISTS perfiles_peluquero;`.execute(db);
}
