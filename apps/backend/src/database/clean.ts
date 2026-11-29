import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';

// Cargar .env desde la raíz del monorepo
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

async function cleanDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('[db:clean] DATABASE_URL no está configurada en el archivo .env');
    process.exit(1);
  }

  const db = new Kysely<any>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({ connectionString }),
    }),
  });

  try {
    console.log('[db:clean] Limpiando datos de la base de datos...');
    await db.deleteFrom('usuarios').execute();
    console.log('[db:clean] Base de datos limpiada. La tabla usuarios ha sido vaciada.');
  } catch (error) {
    console.error('[db:clean] Error al limpiar la base de datos:', error);
  } finally {
    await db.destroy();
  }
}

cleanDatabase();
