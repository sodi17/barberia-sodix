import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-046: POST /api/webhooks/culqi E2E Integration Tests (PostgreSQL Real)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;

  let servicioId: string;
  let peluqueroId: string;
  let clienteId: string;

  let reserva1Id: string;
  let pago1Id: string;

  let reserva2Id: string;
  let pago2Id: string;

  const webhookUser = process.env.CULQI_WEBHOOK_USERNAME || 'sodix_webhook';
  const webhookPass = process.env.CULQI_WEBHOOK_PASSWORD || process.env.CULQI_WEBHOOK_SECRET || 'whsec_barberia_sodix_2026_x89a';
  const basicAuthValid = Buffer.from(`${webhookUser}:${webhookPass}`).toString('base64');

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

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();

    // 1. Crear servicio
    const serv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Servicio Webhook Test T-046',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero Webhook T-046',
        email: `barbero_wh_${Date.now()}@sodix.com`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    // 3. Crear cliente
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Webhook T-046',
        email: `cliente_wh_${Date.now()}@sodix.com`,
        telefono: `988${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteId = cli.id;

    // 4. Crear reserva 1 y pago 1 (para charge.creation.succeeded e idempotencia)
    const inicio1 = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const fin1 = new Date(inicio1.getTime() + 30 * 60 * 1000);
    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio1,
        fecha_hora_fin: fin1,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reserva1Id = r1.id;

    const p1 = await db
      .insertInto('pagos')
      .values({
        reserva_id: reserva1Id,
        monto_abono: '40.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
        estado: 'PENDIENTE',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pago1Id = p1.id;

    // 5. Crear reserva 2 y pago 2 (para prueba de refund)
    const inicio2 = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const fin2 = new Date(inicio2.getTime() + 30 * 60 * 1000);
    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio2,
        fecha_hora_fin: fin2,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reserva2Id = r2.id;

    const p2 = await db
      .insertInto('pagos')
      .values({
        reserva_id: reserva2Id,
        monto_abono: '40.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_para_reembolso_999',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pago2Id = p2.id;
  });

  afterAll(async () => {
    if (db) {
      await db.deleteFrom('pagos').where('reserva_id', 'in', [reserva1Id, reserva2Id]).execute();
      await db.deleteFrom('reservas').where('id', 'in', [reserva1Id, reserva2Id]).execute();
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroId, clienteId]).execute();
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. Rechaza petición al webhook sin autenticación con 401 Unauthorized', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/webhooks/culqi')
      .send({
        object: 'event',
        type: 'charge.creation.succeeded',
        data: { id: 'chr_test_123' },
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('FIRMA_WEBHOOK_REQUERIDA');
  });

  it('2. Rechaza petición con Basic Auth inválido con 401 Unauthorized', async () => {
    const invalidAuth = Buffer.from('sodix_webhook:wrong_secret_123').toString('base64');
    const res = await request(app.getHttpServer())
      .post('/api/webhooks/culqi')
      .set('Authorization', `Basic ${invalidAuth}`)
      .send({
        object: 'event',
        type: 'charge.creation.succeeded',
        data: { id: 'chr_test_123' },
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('FIRMA_WEBHOOK_INVALIDA');
  });

  it('3. Procesa charge.creation.succeeded con data serializada como JSON string de forma atómica', async () => {
    // Enviamos el campo data como JSON String escapado para validar compatibilidad
    const dataString = JSON.stringify({
      id: 'chr_test_webhook_exitoso_001',
      amount: 4000,
      metadata: {
        reserva_id: reserva1Id,
        pago_id: pago1Id,
      },
    });

    const res = await request(app.getHttpServer())
      .post('/api/webhooks/culqi')
      .set('Authorization', `Basic ${basicAuthValid}`)
      .send({
        object: 'event',
        type: 'charge.creation.succeeded',
        data: dataString,
      });

    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);
    expect(res.body.status).toBe('APROBADO');

    // Confirmar en PostgreSQL que pago y reserva fueron actualizados atómicamente
    const pagoEnDb = await db
      .selectFrom('pagos')
      .selectAll()
      .where('id', '=', pago1Id)
      .executeTakeFirst();
    expect(pagoEnDb?.estado).toBe('APROBADO');
    expect(pagoEnDb?.culqi_charge_id).toBe('chr_test_webhook_exitoso_001');

    const reservaEnDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reserva1Id)
      .executeTakeFirst();
    expect(reservaEnDb?.estado).toBe('CONFIRMADA');
  });

  it('4. IDEMPOTENCIA: Enviar el MISMO evento charge.creation.succeeded de nuevo no rompe ni altera datos', async () => {
    const dataString = JSON.stringify({
      id: 'chr_test_webhook_exitoso_001',
      amount: 4000,
      metadata: {
        reserva_id: reserva1Id,
      },
    });

    const res = await request(app.getHttpServer())
      .post('/api/webhooks/culqi')
      .set('Authorization', `Basic ${basicAuthValid}`)
      .send({
        object: 'event',
        type: 'charge.creation.succeeded',
        data: dataString,
      });

    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);
    expect(res.body.status).toBe('IDEMPOTENT_IGNORED');

    // Confirmar que el estado sigue siendo APROBADO y no hay filas duplicadas
    const pagosEnDb = await db
      .selectFrom('pagos')
      .selectAll()
      .where('reserva_id', '=', reserva1Id)
      .execute();
    expect(pagosEnDb.length).toBe(1);
    expect(pagosEnDb[0].estado).toBe('APROBADO');
  });

  it('5. Procesa refund.creation.succeeded cambiando pago a REEMBOLSADO y reserva a CANCELADA', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/webhooks/culqi')
      .set('Authorization', `Basic ${basicAuthValid}`)
      .send({
        object: 'event',
        type: 'refund.creation.succeeded',
        data: {
          id: 'ref_test_webhook_555',
          charge_id: 'chr_test_para_reembolso_999',
          amount: 4000,
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('REEMBOLSADO');

    // Confirmar en base de datos
    const pagoEnDb = await db
      .selectFrom('pagos')
      .selectAll()
      .where('id', '=', pago2Id)
      .executeTakeFirst();
    expect(pagoEnDb?.estado).toBe('REEMBOLSADO');
    expect(pagoEnDb?.culqi_refund_id).toBe('ref_test_webhook_555');

    const reservaEnDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reserva2Id)
      .executeTakeFirst();
    expect(reservaEnDb?.estado).toBe('CANCELADA');
  });
});
