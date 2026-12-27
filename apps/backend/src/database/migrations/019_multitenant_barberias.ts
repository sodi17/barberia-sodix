import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // 1. Agregar rol SUPER_ADMIN al enum rol_usuario
  await sql`ALTER TYPE rol_usuario ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';`.execute(db);

  // 2. Crear tabla de barberías (tenants)
  await sql`
    CREATE TABLE IF NOT EXISTS barberias (
      id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug                      VARCHAR(60) NOT NULL UNIQUE,
      nombre                    VARCHAR(150) NOT NULL,
      logo_url                  TEXT,
      color_acento              VARCHAR(7) NOT NULL DEFAULT '#C8A252',
      telefono                  VARCHAR(30),
      direccion                 VARCHAR(255),
      email_contacto            VARCHAR(255),
      culqi_public_key          VARCHAR(150),
      culqi_secret_key_enc      TEXT,
      culqi_webhook_secret_enc  TEXT,
      culqi_webhook_username    VARCHAR(100),
      culqi_webhook_password_enc TEXT,
      dominio_custom            VARCHAR(255) UNIQUE,
      activa                    BOOLEAN NOT NULL DEFAULT TRUE,
      created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `.execute(db);

  await sql`
    DROP TRIGGER IF EXISTS trg_barberias_updated_at ON barberias;
    CREATE TRIGGER trg_barberias_updated_at
      BEFORE UPDATE ON barberias
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `.execute(db);

  // 3. Insertar Barbería Sodix como Tenant #1 (conservando todos los datos existentes)
  await sql`
    INSERT INTO barberias (slug, nombre, color_acento, activa)
    VALUES ('sodix', 'Barbería Sodix', '#C8A252', TRUE)
    ON CONFLICT (slug) DO NOTHING;
  `.execute(db);

  // 4. Agregar barberia_id (nullable inicialmente) a las tablas del negocio
  const tablas = [
    'usuarios',
    'servicios',
    'horarios_laborales',
    'excepciones_horario',
    'reservas',
    'pagos',
    'movimientos_caja',
    'configuracion',
  ];

  for (const tabla of tablas) {
    await sql
      .raw(`ALTER TABLE ${tabla} ADD COLUMN IF NOT EXISTS barberia_id UUID REFERENCES barberias(id);`)
      .execute(db);

    await sql
      .raw(
        `UPDATE ${tabla} SET barberia_id = (SELECT id FROM barberias WHERE slug = 'sodix') WHERE barberia_id IS NULL;`,
      )
      .execute(db);

    await sql
      .raw(`ALTER TABLE ${tabla} ALTER COLUMN barberia_id SET NOT NULL;`)
      .execute(db);

    await sql
      .raw(`CREATE INDEX IF NOT EXISTS idx_${tabla}_barberia_id ON ${tabla}(barberia_id);`)
      .execute(db);
  }

  // 5. Actualizar restricciones únicas para aislar por barbería
  await sql`ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_email_key;`.execute(db);
  await sql`ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_telefono_key;`.execute(db);
  await sql`
    ALTER TABLE usuarios
      ADD CONSTRAINT usuarios_barberia_email_key UNIQUE (barberia_id, email);
  `.execute(db);
  await sql`
    ALTER TABLE usuarios
      ADD CONSTRAINT usuarios_barberia_telefono_key UNIQUE (barberia_id, telefono);
  `.execute(db);

  // 6. Actualizar PK de configuracion a (barberia_id, clave)
  await sql`ALTER TABLE configuracion DROP CONSTRAINT IF EXISTS configuracion_pkey;`.execute(db);
  await sql`
    ALTER TABLE configuracion
      ADD CONSTRAINT configuracion_pkey PRIMARY KEY (barberia_id, clave);
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE configuracion DROP CONSTRAINT IF EXISTS configuracion_pkey;`.execute(db);
  await sql`ALTER TABLE configuracion ADD CONSTRAINT configuracion_pkey PRIMARY KEY (clave);`.execute(db);

  await sql`ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_barberia_email_key;`.execute(db);
  await sql`ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_barberia_telefono_key;`.execute(db);
  await sql`ALTER TABLE usuarios ADD CONSTRAINT usuarios_email_key UNIQUE (email);`.execute(db);
  await sql`ALTER TABLE usuarios ADD CONSTRAINT usuarios_telefono_key UNIQUE (telefono);`.execute(db);

  const tablas = [
    'configuracion',
    'movimientos_caja',
    'pagos',
    'reservas',
    'excepciones_horario',
    'horarios_laborales',
    'servicios',
    'usuarios',
  ];

  for (const tabla of tablas) {
    await sql.raw(`DROP INDEX IF EXISTS idx_${tabla}_barberia_id;`).execute(db);
    await sql.raw(`ALTER TABLE ${tabla} DROP COLUMN IF EXISTS barberia_id;`).execute(db);
  }

  await sql`DROP TRIGGER IF EXISTS trg_barberias_updated_at ON barberias;`.execute(db);
  await sql`DROP TABLE IF EXISTS barberias;`.execute(db);
}
