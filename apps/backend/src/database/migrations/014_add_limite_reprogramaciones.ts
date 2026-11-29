import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE reservas ADD COLUMN IF NOT EXISTS contador_reprogramaciones INT NOT NULL DEFAULT 0;
  `.execute(db);

  // Inicializar contador en 1 para reservas que ya tienen reprogramada_at poblado
  await sql`
    UPDATE reservas SET contador_reprogramaciones = 1 WHERE reprogramada_at IS NOT NULL;
  `.execute(db);

  await sql`
    INSERT INTO configuracion (clave, valor)
    VALUES ('max_reprogramaciones_por_reserva', '1')
    ON CONFLICT (clave) DO NOTHING;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    DELETE FROM configuracion WHERE clave = 'max_reprogramaciones_por_reserva';
  `.execute(db);

  await sql`
    ALTER TABLE reservas DROP COLUMN IF EXISTS contador_reprogramaciones;
  `.execute(db);
}
