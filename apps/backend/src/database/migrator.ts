import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import dotenv from 'dotenv';
import { FileMigrationProvider, Kysely, Migrator, PostgresDialect } from 'kysely';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config();

async function runMigrator(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL no está definida en las variables de entorno.');
    process.exit(1);
  }

  const db = new Kysely<unknown>({
    dialect: new PostgresDialect({
      pool: new Pool({ connectionString }),
    }),
  });

  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: path.join(__dirname, 'migrations'),
    }),
  });

  const action = process.argv[2] ?? 'up';

  if (action === 'down') {
    console.log('Revertiendo la última migración...');
    const { error, results } = await migrator.migrateDown();

    results?.forEach((it) => {
      if (it.status === 'Success') {
        console.log(`Migración revertida con éxito: ${it.migrationName}`);
      } else if (it.status === 'Error') {
        console.error(`Error al revertir migración: ${it.migrationName}`);
      }
    });

    if (error) {
      console.error('Fallo en rollback:', error);
      await db.destroy();
      process.exit(1);
    }
  } else {
    console.log('Ejecutando migraciones pendientes...');
    const { error, results } = await migrator.migrateToLatest();

    results?.forEach((it) => {
      if (it.status === 'Success') {
        console.log(`Migración ejecutada con éxito: ${it.migrationName}`);
      } else if (it.status === 'Error') {
        console.error(`Error al ejecutar migración: ${it.migrationName}`);
      }
    });

    if (error) {
      console.error('Fallo en migración:', error);
      await db.destroy();
      process.exit(1);
    }
  }

  await db.destroy();
}

runMigrator().catch((err: unknown) => {
  console.error('Error no esperado en el migrador:', err);
  process.exit(1);
});
