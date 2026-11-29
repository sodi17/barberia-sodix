import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import type { Database } from './schema';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  public readonly db: Kysely<Database>;

  constructor(configService: ConfigService) {
    const connectionString = configService.getOrThrow<string>('DATABASE_URL');

    const pool = new Pool({
      connectionString,
      max: 10,
    });

    // Manejar desconexiones de clientes inactivos sin tumbar el proceso de Node.js
    pool.on('error', (err) => {
      // 57P01: terminating connection due to administrator command (reinicio de Postgres o cierre de socket)
      console.warn('[DatabaseService] Error en cliente inactivo del pool de PostgreSQL (se reconectará automáticamente):', err.message);
    });

    this.db = new Kysely<Database>({
      dialect: new PostgresDialect({
        pool,
      }),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.db.destroy();
  }
}
