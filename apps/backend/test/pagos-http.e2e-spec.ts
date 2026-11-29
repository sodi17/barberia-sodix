import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, BadRequestException } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import { TokenService } from '../src/auth/token.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';
import { PAYMENT_GATEWAY, type IPaymentGateway } from '../src/payments/payment-gateway.interface';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-045: POST /api/pagos HTTP E2E Tests (IDOR, Idempotencia y PostgreSQL Real)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;
  let clienteId: string;
  let otroClienteId: string;

  let tokenCliente: string;
  let tokenOtroCliente: string;

  let reservaValidaId: string;
  let reservaRechazoId: string;
  let reservaYapeId: string;

  // Mock gateway para pruebas E2E determinísticas
  const mockPaymentGateway: IPaymentGateway = {
    crearCargo: async (params) => {
      if (params.token === 'tkn_test_rechazo') {
        throw new BadRequestException({
          error: {
            code: 'PAGO_RECHAZADO',
            message: 'Fondos insuficientes en la tarjeta.',
          },
        });
      }
      return {
        id: `chr_test_${Date.now()}`,
        montoCentavos: params.montoCentavos,
        moneda: 'PEN',
        estado: 'APROBADO',
        proveedor: 'CULQI',
      };
    },
    crearReembolso: async () => ({
      id: 'ref_test_123',
      estado: 'REEMBOLSADO',
      montoCentavos: 3500,
      proveedor: 'CULQI',
    }),
    validarFirmaWebhook: () => true,
  };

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
    })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(mockPaymentGateway)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();

    tokenService = app.get(TokenService);

    // 1. Crear servicio de prueba
    const serv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte E2E Pagos T-045',
        duracion_minutos: 30,
        precio: '35.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero de prueba
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero Pagos T-045',
        email: `barbero_pagos_${Date.now()}@sodix.com`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    // 3. Crear cliente 1
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Pagos 1',
        email: `cliente_pagos1_${Date.now()}@sodix.com`,
        telefono: `988${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteId = cli.id;
    tokenCliente = await tokenService.signToken({
      sub: cli.id,
      email: cli.email,
      rol: 'CLIENTE',
    });

    // 4. Crear cliente 2 (para prueba de IDOR)
    const otroCli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Pagos 2',
        email: `cliente_pagos2_${Date.now()}@sodix.com`,
        telefono: `989${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    otroClienteId = otroCli.id;
    tokenOtroCliente = await tokenService.signToken({
      sub: otroCli.id,
      email: otroCli.email,
      rol: 'CLIENTE',
    });

    // 5. Crear reservas de prueba en PENDIENTE_PAGO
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
        precio_snapshot: '35.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaValidaId = r1.id;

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
        precio_snapshot: '35.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaRechazoId = r2.id;

    const inicio3 = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const fin3 = new Date(inicio3.getTime() + 30 * 60 * 1000);
    const r3 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio3,
        fecha_hora_fin: fin3,
        precio_snapshot: '35.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaYapeId = r3.id;
  });

  afterAll(async () => {
    if (db) {
      await db.deleteFrom('pagos').where('reserva_id', 'in', [reservaValidaId, reservaRechazoId, reservaYapeId].filter(Boolean)).execute();
      await db.deleteFrom('reservas').where('id', 'in', [reservaValidaId, reservaRechazoId, reservaYapeId].filter(Boolean)).execute();
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroId, clienteId, otroClienteId]).execute();
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. Pago aprobado -> reserva pasa a CONFIRMADA, pago APROBADO, culqi_charge_id guardado', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        reservaId: reservaValidaId,
        culqiToken: 'tkn_test_valido_123',
        medioPago: 'TARJETA',
      });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('APROBADO');
    expect(res.body.montoAbono).toBe(35);
    expect(res.body.culqiChargeId).toMatch(/^chr_test_/);

    // Verificar en BD
    const reservaEnDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaValidaId)
      .executeTakeFirst();
    expect(reservaEnDb?.estado).toBe('CONFIRMADA');

    const pagoEnDb = await db
      .selectFrom('pagos')
      .selectAll()
      .where('reserva_id', '=', reservaValidaId)
      .executeTakeFirst();
    expect(pagoEnDb?.estado).toBe('APROBADO');
    expect(pagoEnDb?.culqi_charge_id).toBe(res.body.culqiChargeId);
  });

  it('2. IDEMPOTENCIA: mandar la MISMA petición POST /api/pagos DOS VECES seguidas -> devuelve pago existente sin duplicar', async () => {
    const resRepetido = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        reservaId: reservaValidaId,
        culqiToken: 'tkn_test_valido_123',
        medioPago: 'TARJETA',
      });

    expect(resRepetido.status).toBe(200);
    expect(resRepetido.body.estado).toBe('APROBADO');

    // Confirmar que en la BD solo existe exactamente 1 pago para esa reserva
    const pagosEnDb = await db
      .selectFrom('pagos')
      .selectAll()
      .where('reserva_id', '=', reservaValidaId)
      .execute();
    expect(pagosEnDb.length).toBe(1);
  });

  it('3. Pago rechazado -> reserva sigue PENDIENTE_PAGO, pago RECHAZADO, respuesta 400 sin error 500', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        reservaId: reservaRechazoId,
        culqiToken: 'tkn_test_rechazo',
        medioPago: 'TARJETA',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PAGO_RECHAZADO');

    // Confirmar que la reserva NO pasó a CONFIRMADA
    const reservaEnDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaRechazoId)
      .executeTakeFirst();
    expect(reservaEnDb?.estado).toBe('PENDIENTE_PAGO');

    // Confirmar que el pago quedó en RECHAZADO
    const pagoEnDb = await db
      .selectFrom('pagos')
      .select('estado')
      .where('reserva_id', '=', reservaRechazoId)
      .executeTakeFirst();
    expect(pagoEnDb?.estado).toBe('RECHAZADO');
  });

  it('4. Protección IDOR: intentar pagar una reserva de otro usuario falla con 403 Forbidden', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenOtroCliente}`])
      .send({
        reservaId: reservaValidaId,
        culqiToken: 'tkn_test_valido_123',
        medioPago: 'TARJETA',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NO_AUTORIZADO');
  });

  it('5. Manipulación de monto: enviar monto a mano en el body es rechazado por el schema estricto', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        reservaId: reservaValidaId,
        culqiToken: 'tkn_test_valido_123',
        medioPago: 'TARJETA',
        monto: 0.01, // Intento de manipulación de precio
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('6. Token de Yape (ype_...): autodetecta y guarda YAPE en BD y respuesta', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        reservaId: reservaYapeId,
        culqiToken: 'ype_test_yape_9999',
        medioPago: 'TARJETA',
      });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('APROBADO');
    expect(res.body.medioPago).toBe('YAPE');

    // Verificar en BD
    const pagoEnDb = await db
      .selectFrom('pagos')
      .selectAll()
      .where('reserva_id', '=', reservaYapeId)
      .executeTakeFirst();
    expect(pagoEnDb?.estado).toBe('APROBADO');
    expect(pagoEnDb?.medio_pago).toBe('YAPE');
  });
});
