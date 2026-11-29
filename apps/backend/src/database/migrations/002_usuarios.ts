import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE TYPE rol_usuario AS ENUM ('CLIENTE', 'PELUQUERO', 'ADMINISTRADOR');`.execute(db);

  await sql`
    CREATE OR REPLACE FUNCTION set_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = now();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `.execute(db);

  await sql`
    CREATE TABLE usuarios (
      id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nombre         VARCHAR(150) NOT NULL,
      email          VARCHAR(255) NOT NULL UNIQUE,
      telefono       VARCHAR(20) NOT NULL UNIQUE,
      password_hash  TEXT NOT NULL,
      rol            rol_usuario NOT NULL DEFAULT 'CLIENTE',
      activo         BOOLEAN NOT NULL DEFAULT TRUE,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `.execute(db);

  await sql`
    CREATE TRIGGER trg_usuarios_updated_at
      BEFORE UPDATE ON usuarios
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TRIGGER IF EXISTS trg_usuarios_updated_at ON usuarios;`.execute(db);
  await sql`DROP TABLE IF EXISTS usuarios;`.execute(db);
  await sql`DROP FUNCTION IF EXISTS set_updated_at();`.execute(db);
  await sql`DROP TYPE IF EXISTS rol_usuario;`.execute(db);
}
