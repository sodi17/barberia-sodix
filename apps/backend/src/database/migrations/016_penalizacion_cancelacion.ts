import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // 1. Nuevas claves en la tabla configuracion
  await sql`
    INSERT INTO configuracion (clave, valor) VALUES
      ('accion_cancelacion_tardia', 'BLOQUEAR'),
      ('tipo_penalizacion_cancelacion', 'PORCENTAJE'),
      ('porcentaje_penalizacion_cancelacion', '50'),
      ('monto_fijo_penalizacion_cancelacion', '15.00')
    ON CONFLICT (clave) DO NOTHING;
  `.execute(db);

  // 2. Nuevas columnas de auditoría en la tabla pagos
  await sql`
    ALTER TABLE pagos
      ADD COLUMN IF NOT EXISTS monto_reembolsado NUMERIC(10, 2) NULL,
      ADD COLUMN IF NOT EXISTS monto_retenido NUMERIC(10, 2) NULL;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE pagos
      DROP COLUMN IF EXISTS monto_reembolsado,
      DROP COLUMN IF EXISTS monto_retenido;
  `.execute(db);

  await sql`
    DELETE FROM configuracion
    WHERE clave IN (
      'accion_cancelacion_tardia',
      'tipo_penalizacion_cancelacion',
      'porcentaje_penalizacion_cancelacion',
      'monto_fijo_penalizacion_cancelacion'
    );
  `.execute(db);
}
