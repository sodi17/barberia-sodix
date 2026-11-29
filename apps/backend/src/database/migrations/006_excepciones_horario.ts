import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE TYPE tipo_excepcion AS ENUM ('CIERRE', 'HORARIO_ESPECIAL');`.execute(db);

  await sql`
    CREATE TABLE excepciones_horario (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      peluquero_id  UUID REFERENCES usuarios(id) ON DELETE CASCADE,
      fecha         DATE NOT NULL,
      tipo          tipo_excepcion NOT NULL,
      hora_inicio   TIME,
      hora_fin      TIME,
      motivo        VARCHAR(255)
    );
  `.execute(db);

  await sql`
    CREATE INDEX idx_excepciones_fecha ON excepciones_horario(fecha);
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_excepciones_fecha;`.execute(db);
  await sql`DROP TABLE IF EXISTS excepciones_horario;`.execute(db);
  await sql`DROP TYPE IF EXISTS tipo_excepcion;`.execute(db);
}
