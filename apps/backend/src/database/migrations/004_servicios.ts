import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE servicios (
      id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nombre            VARCHAR(150) NOT NULL,
      descripcion       TEXT,
      duracion_minutos  INTEGER NOT NULL CHECK (duracion_minutos > 0),
      precio            NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
      activo            BOOLEAN NOT NULL DEFAULT TRUE,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `.execute(db);

  await sql`
    CREATE TRIGGER trg_servicios_updated_at
      BEFORE UPDATE ON servicios
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TRIGGER IF EXISTS trg_servicios_updated_at ON servicios;`.execute(db);
  await sql`DROP TABLE IF EXISTS servicios;`.execute(db);
}
