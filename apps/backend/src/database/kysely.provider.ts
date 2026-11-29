import { DatabaseService } from './database.service';
import type { Database } from './schema';
import type { Kysely } from 'kysely';

export const DATABASE_CONNECTION = 'DATABASE_CONNECTION';

export const kyselyProvider = {
  provide: DATABASE_CONNECTION,
  inject: [DatabaseService],
  useFactory: (databaseService: DatabaseService): Kysely<Database> => {
    return databaseService.db;
  },
};
