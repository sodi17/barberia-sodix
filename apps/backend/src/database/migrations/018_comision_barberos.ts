import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    INSERT INTO configuracion (clave, valor) VALUES
      ('tipo_comision_barbero', 'PORCENTAJE'),
      ('porcentaje_comision_barbero', '0'),
      ('monto_fijo_comision_barbero', '0.00')
    ON CONFLICT (clave) DO NOTHING;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    DELETE FROM configuracion
    WHERE clave IN (
      'tipo_comision_barbero',
      'porcentaje_comision_barbero',
      'monto_fijo_comision_barbero'
    );
  `.execute(db);
}
