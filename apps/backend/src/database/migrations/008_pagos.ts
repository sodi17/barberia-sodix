import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE TYPE medio_pago AS ENUM ('TARJETA', 'YAPE');`.execute(db);
  await sql`CREATE TYPE estado_pago AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO', 'REEMBOLSADO');`.execute(db);

  await sql`
    CREATE TABLE pagos (
      id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      reserva_id        UUID NOT NULL UNIQUE REFERENCES reservas(id) ON DELETE CASCADE,
      monto_abono       NUMERIC(10,2) NOT NULL CHECK (monto_abono >= 0),
      saldo_pendiente   NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (saldo_pendiente >= 0),
      medio_pago        medio_pago NOT NULL,
      estado            estado_pago NOT NULL DEFAULT 'PENDIENTE',
      culqi_charge_id   VARCHAR(100),
      culqi_refund_id   VARCHAR(100),
      created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `.execute(db);

  await sql`
    CREATE TRIGGER trg_pagos_updated_at
      BEFORE UPDATE ON pagos
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TRIGGER IF EXISTS trg_pagos_updated_at ON pagos;`.execute(db);
  await sql`DROP TABLE IF EXISTS pagos;`.execute(db);
  await sql`DROP TYPE IF EXISTS estado_pago;`.execute(db);
  await sql`DROP TYPE IF EXISTS medio_pago;`.execute(db);
}
