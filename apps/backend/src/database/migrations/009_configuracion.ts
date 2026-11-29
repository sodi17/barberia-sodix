import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE configuracion (
      clave       VARCHAR(100) PRIMARY KEY,
      valor       TEXT NOT NULL,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `.execute(db);

  await sql`
    CREATE TRIGGER trg_configuracion_updated_at
      BEFORE UPDATE ON configuracion
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `.execute(db);

  await sql`
    INSERT INTO configuracion (clave, valor) VALUES
      ('porcentaje_abono', '100'),
      ('anticipacion_minima_horas', '1'),
      ('horizonte_maximo_dias', '60'),
      ('limite_cancelacion_horas', '2'),
      ('ventana_reserva_temporal_minutos', '10'),
      ('permitir_pago_en_local_reserva_manual', 'true');
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TRIGGER IF EXISTS trg_configuracion_updated_at ON configuracion;`.execute(db);
  await sql`DROP TABLE IF EXISTS configuracion;`.execute(db);
}
