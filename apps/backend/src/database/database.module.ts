import { Inject, Logger, Module, OnModuleInit } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DatabaseService } from './database.service';
import { DATABASE_CONNECTION, kyselyProvider } from './kysely.provider';
export { DATABASE_CONNECTION };
import type { Database } from './schema';

@Module({
  providers: [DatabaseService, kyselyProvider],
  exports: [DatabaseService, DATABASE_CONNECTION],
})
export class DatabaseModule implements OnModuleInit {
  private readonly logger = new Logger(DatabaseModule.name);

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await sql`SELECT 1`.execute(this.db);
      this.logger.log('Conexión exitosa a PostgreSQL 16 vía Kysely');
    } catch (error: unknown) {
      this.logger.error('Error al conectar a la base de datos PostgreSQL', error);
      throw error;
    }
  }
}
