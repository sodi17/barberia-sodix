import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TYPE estado_reserva AS ENUM (
      'PENDIENTE_PAGO',
      'CONFIRMADA',
      'COMPLETADA',
      'CANCELADA',
      'NO_SHOW'
    );
  `.execute(db);

  await sql`
    CREATE TABLE reservas (
      id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      cliente_id                  UUID NOT NULL REFERENCES usuarios(id),
      peluquero_id                UUID NOT NULL REFERENCES usuarios(id),
      servicio_id                 UUID NOT NULL REFERENCES servicios(id),
      fecha_hora_inicio           TIMESTAMPTZ NOT NULL,
      fecha_hora_fin              TIMESTAMPTZ NOT NULL,
      precio_snapshot             NUMERIC(10,2) NOT NULL,
      duracion_snapshot_minutos   INTEGER NOT NULL,
      estado                      estado_reserva NOT NULL DEFAULT 'PENDIENTE_PAGO',
      reserva_origen_id           UUID REFERENCES reservas(id),
      created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
      CHECK (fecha_hora_fin > fecha_hora_inicio)
    );
  `.execute(db);

  await sql`
    CREATE TRIGGER trg_reservas_updated_at
      BEFORE UPDATE ON reservas
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `.execute(db);

  await sql`
    CREATE INDEX idx_reservas_peluquero_fecha ON reservas(peluquero_id, fecha_hora_inicio);
  `.execute(db);

  await sql`
    CREATE INDEX idx_reservas_cliente ON reservas(cliente_id);
  `.execute(db);

  await sql`
    ALTER TABLE reservas ADD COLUMN periodo tstzrange
      GENERATED ALWAYS AS (tstzrange(fecha_hora_inicio, fecha_hora_fin, '[)')) STORED;
  `.execute(db);

  await sql`
    ALTER TABLE reservas ADD CONSTRAINT no_solapamiento_peluquero
      EXCLUDE USING gist (peluquero_id WITH =, periodo WITH &&)
      WHERE (estado IN ('PENDIENTE_PAGO', 'CONFIRMADA'));
  `.execute(db);

  await sql`
    ALTER TABLE reservas ADD CONSTRAINT no_solapamiento_cliente
      EXCLUDE USING gist (cliente_id WITH =, periodo WITH &&)
      WHERE (estado IN ('PENDIENTE_PAGO', 'CONFIRMADA'));
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE reservas DROP CONSTRAINT IF EXISTS no_solapamiento_cliente;`.execute(db);
  await sql`ALTER TABLE reservas DROP CONSTRAINT IF EXISTS no_solapamiento_peluquero;`.execute(db);
  await sql`DROP INDEX IF EXISTS idx_reservas_cliente;`.execute(db);
  await sql`DROP INDEX IF EXISTS idx_reservas_peluquero_fecha;`.execute(db);
  await sql`DROP TRIGGER IF EXISTS trg_reservas_updated_at ON reservas;`.execute(db);
  await sql`DROP TABLE IF EXISTS reservas;`.execute(db);
  await sql`DROP TYPE IF EXISTS estado_reserva;`.execute(db);
}
