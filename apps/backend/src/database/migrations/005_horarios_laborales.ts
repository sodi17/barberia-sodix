import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE horarios_laborales (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      peluquero_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      dia_semana    SMALLINT NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
      hora_inicio   TIME NOT NULL,
      hora_fin      TIME NOT NULL,
      CHECK (hora_fin > hora_inicio)
    );
  `.execute(db);

  await sql`
    CREATE INDEX idx_horarios_peluquero ON horarios_laborales(peluquero_id);
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_horarios_peluquero;`.execute(db);
  await sql`DROP TABLE IF EXISTS horarios_laborales;`.execute(db);
}
