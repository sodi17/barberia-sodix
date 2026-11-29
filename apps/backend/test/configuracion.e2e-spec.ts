import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { ConfiguracionRepository } from '../src/configuracion/configuracion.repository';
import { ConfiguracionService } from '../src/configuracion/configuracion.service';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-043: ConfiguracionService Real PostgreSQL Integration Tests', () => {
  let db: Kysely<Database>;
  let configRepo: ConfiguracionRepository;
  let configService: ConfiguracionService;
  let porcentajeAbonoOriginal: string | undefined;

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL no está configurada');
    }

    db = new Kysely<Database>({
      dialect: new PostgresDialect({
        pool: new Pool({ connectionString }),
      }),
    });

    configRepo = new ConfiguracionRepository(db);
    configService = new ConfiguracionService(configRepo);

    // Guardar el valor original en BD para restaurarlo exactamente al terminar
    porcentajeAbonoOriginal = await configRepo.obtenerValor('porcentaje_abono');
  });

  afterAll(async () => {
    if (db) {
      // Restaurar el valor original de porcentaje_abono (default 100)
      const restaurarValor = porcentajeAbonoOriginal || '100';
      await configRepo.actualizarValor('porcentaje_abono', restaurarValor);
      await db.destroy();
    }
  });

  it('1. Con porcentaje_abono = 100 en BD y precio 35.00 -> montoAbono = 35.00, saldoPendiente = 0.00', async () => {
    await configService.actualizarPorcentajeAbono(100);

    const pct = await configService.obtenerPorcentajeAbono();
    expect(pct).toBe(100);

    const desglose = configService.calcularMontoAbono(35.0, pct);
    expect(desglose.montoAbono).toBe(35.0);
    expect(desglose.saldoPendiente).toBe(0.0);
    expect(desglose.montoAbono + desglose.saldoPendiente).toBe(35.0);
  });

  it('2. Cambiar porcentaje_abono a 50 -> precio 35.00 -> montoAbono = 17.50, saldoPendiente = 17.50', async () => {
    await configService.actualizarPorcentajeAbono(50);

    const pct = await configService.obtenerPorcentajeAbono();
    expect(pct).toBe(50);

    const desglose = configService.calcularMontoAbono(35.0, pct);
    expect(desglose.montoAbono).toBe(17.5);
    expect(desglose.saldoPendiente).toBe(17.5);
    expect(desglose.montoAbono + desglose.saldoPendiente).toBe(35.0);
  });

  it('3. Precio con decimales complejos (33.33 al 50%) -> desglose seguro sin errores de punto flotante', async () => {
    const pct = await configService.obtenerPorcentajeAbono();
    expect(pct).toBe(50);

    const desglose = configService.calcularMontoAbono('33.33', pct);
    expect(desglose.montoAbono).toBe(16.67);
    expect(desglose.saldoPendiente).toBe(16.66);
    expect(Number((desglose.montoAbono + desglose.saldoPendiente).toFixed(2))).toBe(33.33);
  });

  it('4. Restaura porcentaje_abono a 100 en la base de datos al finalizar', async () => {
    await configService.actualizarPorcentajeAbono(100);
    const pctFinal = await configService.obtenerPorcentajeAbono();
    expect(pctFinal).toBe(100);

    const valorEnTabla = await configRepo.obtenerValor('porcentaje_abono');
    expect(valorEnTabla).toBe('100');
  });
});
