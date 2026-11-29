import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { PagosRepository } from '../src/payments/pagos.repository';
import { PagosService } from '../src/payments/pagos.service';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-042: PagosRepository & PagosService Real PostgreSQL Integration Tests', () => {
  let db: Kysely<Database>;
  let pagosRepo: PagosRepository;
  let pagosService: PagosService;

  let servicioId: string;
  let peluqueroId: string;
  let clienteId: string;
  let reservaId: string;
  let reserva2Id: string;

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

    pagosRepo = new PagosRepository(db);
    pagosService = new PagosService(
      pagosRepo,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    // 1. Crear servicio de prueba
    const srv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Servicio Test Pagos T-042',
        duracion_minutos: 30,
        precio: '50.00',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    servicioId = srv.id;

    // 2. Crear peluquero de prueba
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test Pagos T-042',
        email: `peluquero-pagos-${Date.now()}-${Math.random()}@test.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: 'hash_test',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    // 3. Crear cliente de prueba
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test Pagos T-042',
        email: `cliente-pagos-${Date.now()}-${Math.random()}@test.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: 'hash_test',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = cli.id;

    // 4. Crear Reserva 1 en estado PENDIENTE_PAGO
    const fechaFutura = new Date();
    fechaFutura.setDate(fechaFutura.getDate() + 10);
    const inicio1 = new Date(fechaFutura);
    inicio1.setHours(10, 0, 0, 0);
    const fin1 = new Date(fechaFutura);
    fin1.setHours(10, 30, 0, 0);

    const res1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio1,
        fecha_hora_fin: fin1,
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    reservaId = res1.id;

    // 5. Crear Reserva 2 para pruebas de rechazo
    const inicio2 = new Date(fechaFutura);
    inicio2.setHours(11, 0, 0, 0);
    const fin2 = new Date(fechaFutura);
    fin2.setHours(11, 30, 0, 0);

    const res2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio2,
        fecha_hora_fin: fin2,
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    reserva2Id = res2.id;
  });

  afterAll(async () => {
    if (db) {
      if (reservaId || reserva2Id) {
        await db
          .deleteFrom('pagos')
          .where('reserva_id', 'in', [reservaId, reserva2Id].filter(Boolean))
          .execute();
        await db
          .deleteFrom('reservas')
          .where('id', 'in', [reservaId, reserva2Id].filter(Boolean))
          .execute();
      }
      if (peluqueroId || clienteId) {
        await db
          .deleteFrom('usuarios')
          .where('id', 'in', [peluqueroId, clienteId].filter(Boolean))
          .execute();
      }
      if (servicioId) {
        await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      }
      await db.destroy();
    }
  });

  it('1. crear() -> inserta y confirma el pago en estado PENDIENTE', async () => {
    const nuevoPago = await pagosService.crear(reservaId, 25.0, 25.0, 'TARJETA');

    expect(nuevoPago).toBeDefined();
    expect(nuevoPago.id).toBeDefined();
    expect(nuevoPago.reserva_id).toBe(reservaId);
    expect(Number(nuevoPago.monto_abono)).toBe(25);
    expect(Number(nuevoPago.saldo_pendiente)).toBe(25);
    expect(nuevoPago.medio_pago).toBe('TARJETA');
    expect(nuevoPago.estado).toBe('PENDIENTE');
    expect(nuevoPago.culqi_charge_id).toBeNull();
    expect(nuevoPago.culqi_refund_id).toBeNull();

    // Confirmar que buscarPorReservaId lo encuentra
    const encontrado = await pagosService.buscarPorReservaId(reservaId);
    expect(encontrado).toBeDefined();
    expect(encontrado?.id).toBe(nuevoPago.id);
  });

  it('2. marcarAprobado() -> confirma el cambio de estado a APROBADO y guarda culqi_charge_id', async () => {
    const pagoExistente = await pagosService.buscarPorReservaId(reservaId);
    expect(pagoExistente).toBeDefined();

    const pagoAprobado = await pagosService.marcarAprobado(
      pagoExistente!.id,
      'chr_test_integration_12345',
    );

    expect(pagoAprobado).toBeDefined();
    expect(pagoAprobado?.estado).toBe('APROBADO');
    expect(pagoAprobado?.culqi_charge_id).toBe('chr_test_integration_12345');

    // Comprobar en base de datos directamente
    const pagoEnBd = await db
      .selectFrom('pagos')
      .selectAll()
      .where('id', '=', pagoExistente!.id)
      .executeTakeFirst();

    expect(pagoEnBd?.estado).toBe('APROBADO');
    expect(pagoEnBd?.culqi_charge_id).toBe('chr_test_integration_12345');
  });

  it('3. crear() de un SEGUNDO pago para la misma reservaId -> falla con error UNIQUE de PostgreSQL (23505)', async () => {
    // La tabla pagos tiene UNIQUE(reserva_id) según database.md §5.7
    // Verificamos que el repositorio no oculte el error con un try/catch silencioso
    await expect(
      pagosService.crear(reservaId, 25.0, 25.0, 'YAPE'),
    ).rejects.toThrow();

    try {
      await pagosService.crear(reservaId, 25.0, 25.0, 'YAPE');
      expect.fail('Debería haber lanzado un error de clave duplicada');
    } catch (err: any) {
      // Código de PostgreSQL para unique_violation es 23505
      expect(err?.code).toBe('23505');
    }
  });

  it('4. marcarReembolsado() sobre el pago aprobado -> confirma el cambio a REEMBOLSADO y guarda culqi_refund_id', async () => {
    const pagoExistente = await pagosService.buscarPorReservaId(reservaId);
    expect(pagoExistente).toBeDefined();

    const pagoReembolsado = await pagosService.marcarReembolsado(
      pagoExistente!.id,
      'ref_test_integration_99999',
    );

    expect(pagoReembolsado).toBeDefined();
    expect(pagoReembolsado?.estado).toBe('REEMBOLSADO');
    expect(pagoReembolsado?.culqi_refund_id).toBe('ref_test_integration_99999');
    expect(pagoReembolsado?.culqi_charge_id).toBe('chr_test_integration_12345');
  });

  it('5. marcarRechazado() -> confirma el cambio a RECHAZADO en una reserva independiente', async () => {
    const pago2 = await pagosService.crear(reserva2Id, 50.0, 0.0, 'YAPE');
    expect(pago2.estado).toBe('PENDIENTE');

    const pagoRechazado = await pagosService.marcarRechazado(pago2.id);
    expect(pagoRechazado).toBeDefined();
    expect(pagoRechazado?.estado).toBe('RECHAZADO');
  });
});
