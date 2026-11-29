import * as argon2 from 'argon2';
import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  const email = process.env.ADMIN_INICIAL_EMAIL?.trim();
  const telefono = process.env.ADMIN_INICIAL_TELEFONO?.trim();
  const password = process.env.ADMIN_INICIAL_PASSWORD?.trim();
  const nombre = process.env.ADMIN_INICIAL_NOMBRE?.trim() || 'Administrador Principal';

  if (!email || !telefono || !password) {
    throw new Error(
      'Migración 011_seed_admin_inicial falló: Las variables de entorno ADMIN_INICIAL_EMAIL, ADMIN_INICIAL_TELEFONO y ADMIN_INICIAL_PASSWORD deben estar definidas y no vacías en el archivo .env para realizar el seed del primer administrador (ver database.md §8-bis y decisions.md D-010).',
    );
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
  });

  await sql`
    INSERT INTO usuarios (nombre, email, telefono, password_hash, rol, activo)
    VALUES (${nombre}, ${email}, ${telefono}, ${passwordHash}, 'ADMINISTRADOR', true)
    ON CONFLICT (email) DO UPDATE SET
      password_hash = ${passwordHash},
      telefono = ${telefono},
      rol = 'ADMINISTRADOR',
      activo = true;
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  const email = process.env.ADMIN_INICIAL_EMAIL?.trim();
  if (email) {
    await sql`
      DELETE FROM usuarios WHERE email = ${email} AND rol = 'ADMINISTRADOR';
    `.execute(db);
  }
}
