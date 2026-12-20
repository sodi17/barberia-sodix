import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE TYPE tipo_movimiento_caja AS ENUM ('INGRESO', 'REEMBOLSO');`.execute(db);
  await sql`CREATE TYPE origen_movimiento_caja AS ENUM ('WEB', 'LOCAL');`.execute(db);

  await sql`
    CREATE TABLE movimientos_caja (
      id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      reserva_id        UUID NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
      monto             NUMERIC(10,2) NOT NULL CHECK (monto > 0),
      medio_pago        medio_pago NOT NULL,
      tipo              tipo_movimiento_caja NOT NULL,
      origen            origen_movimiento_caja NOT NULL,
      nota              VARCHAR(250),
      registrado_por_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `.execute(db);

  await sql`
    CREATE INDEX idx_movimientos_caja_created_at ON movimientos_caja (created_at);
  `.execute(db);

  // Backfill de ingresos aprobados históricos
  await sql`
    INSERT INTO movimientos_caja (reserva_id, monto, medio_pago, tipo, origen, nota, created_at)
    SELECT
      p.reserva_id,
      p.monto_abono,
      p.medio_pago,
      'INGRESO'::tipo_movimiento_caja,
      CASE
        WHEN p.medio_pago = 'EFECTIVO' OR p.culqi_charge_id = 'MANUAL_LOCAL'
          THEN 'LOCAL'::origen_movimiento_caja
        ELSE 'WEB'::origen_movimiento_caja
      END,
      'Migración histórica de pago',
      p.created_at
    FROM pagos p
    WHERE p.estado IN ('APROBADO', 'REEMBOLSADO')
      AND p.monto_abono > 0;
  `.execute(db);

  // Backfill de reembolsos históricos
  await sql`
    INSERT INTO movimientos_caja (reserva_id, monto, medio_pago, tipo, origen, nota, created_at)
    SELECT
      p.reserva_id,
      COALESCE(p.monto_reembolsado, p.monto_abono),
      p.medio_pago,
      'REEMBOLSO'::tipo_movimiento_caja,
      CASE
        WHEN p.medio_pago = 'EFECTIVO' OR p.culqi_charge_id = 'MANUAL_LOCAL'
          THEN 'LOCAL'::origen_movimiento_caja
        ELSE 'WEB'::origen_movimiento_caja
      END,
      'Migración histórica de reembolso',
      p.updated_at
    FROM pagos p
    WHERE p.estado = 'REEMBOLSADO'
      AND COALESCE(p.monto_reembolsado, p.monto_abono) > 0;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_movimientos_caja_created_at;`.execute(db);
  await sql`DROP TABLE IF EXISTS movimientos_caja;`.execute(db);
  await sql`DROP TYPE IF EXISTS origen_movimiento_caja;`.execute(db);
  await sql`DROP TYPE IF EXISTS tipo_movimiento_caja;`.execute(db);
}
