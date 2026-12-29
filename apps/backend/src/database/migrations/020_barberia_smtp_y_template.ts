import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE barberias
      ADD COLUMN IF NOT EXISTS smtp_host VARCHAR(255),
      ADD COLUMN IF NOT EXISTS smtp_port INTEGER,
      ADD COLUMN IF NOT EXISTS smtp_secure BOOLEAN,
      ADD COLUMN IF NOT EXISTS smtp_user VARCHAR(255),
      ADD COLUMN IF NOT EXISTS smtp_pass_enc TEXT,
      ADD COLUMN IF NOT EXISTS email_from VARCHAR(255),
      ADD COLUMN IF NOT EXISTS plantilla_email VARCHAR(50) NOT NULL DEFAULT 'default';
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE barberias
      DROP COLUMN IF EXISTS smtp_host,
      DROP COLUMN IF EXISTS smtp_port,
      DROP COLUMN IF EXISTS smtp_secure,
      DROP COLUMN IF EXISTS smtp_user,
      DROP COLUMN IF EXISTS smtp_pass_enc,
      DROP COLUMN IF EXISTS email_from,
      DROP COLUMN IF EXISTS plantilla_email;
  `.execute(db);
}
