import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE cuentas_externas (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      usuario_id   UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      proveedor    VARCHAR(50) NOT NULL,
      id_externo   VARCHAR(255) NOT NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (proveedor, id_externo),
      UNIQUE (usuario_id, proveedor)
    );
  `.execute(db);

  await sql`
    CREATE INDEX idx_cuentas_externas_usuario ON cuentas_externas(usuario_id);
  `.execute(db);

  await sql`
    ALTER TABLE usuarios ALTER COLUMN password_hash DROP NOT NULL;
    ALTER TABLE usuarios ALTER COLUMN telefono DROP NOT NULL;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_cuentas_externas_usuario;`.execute(db);
  await sql`DROP TABLE IF EXISTS cuentas_externas;`.execute(db);

  // NOTA: No se ejecutan 'SET NOT NULL' en password_hash o telefono en down()
  // porque si existen usuarios registrados mediante Google (con password_hash o telefono = NULL),
  // la instruccion fallaria por restriccion NOT NULL. Permitir NULL es compatible hacia atras.
}
