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
import { TokenService } from '../src/auth/token.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';
import { PAYMENT_GATEWAY, type IPaymentGateway } from '../src/payments/payment-gateway.interface';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-092: E2E Cancelación y Reembolso Automático (Casos de Uso CU-02 y CU-08)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;

  let cliente1Id: string;
  let tokenCliente1: string;

  let cliente2Id: string;
  let tokenCliente2: string;

  let reservaDentroPlazoId: string;
  let pagoDentroPlazoId: string;

  let reservaFueraPlazoId: string;
  let pagoFueraPlazoId: string;

  let reservaCompletadaId: string;

  const mockPaymentGateway: IPaymentGateway = {
    crearCargo: async () => ({
      id: 'chr_cancel_test',
      montoCentavos: 4000,
      moneda: 'PEN',
      estado: 'APROBADO',
      proveedor: 'CULQI',
    }),
    crearReembolso: async (params) => ({
      id: `ref_mock_${Date.now()}`,
      estado: 'REEMBOLSADO',
      tipo: 'DEVOLUCION',
      montoCentavos: params.montoCentavos,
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

    // 1. Crear servicio
    const serv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Reembolso CU-02',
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
        nombre: 'Barbero Reembolso',
        email: `barbero.reembolso.${Date.now()}@sodix.pe`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    // Horario laboral para 7 días
    for (let d = 0; d < 7; d++) {
      await db
        .insertInto('horarios_laborales')
        .values({
          peluquero_id: peluqueroId,
          dia_semana: d,
          hora_inicio: '09:00',
          hora_fin: '19:00',
        })
        .execute();
    }

    // 3. Crear Clientes
    const cl1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Uno Dueño',
        email: `cliente1.cancel.${Date.now()}@sodix.pe`,
        telefono: `911${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente1Id = cl1.id;
    tokenCliente1 = await tokenService.signToken({
      sub: cliente1Id,
      email: cl1.email,
      rol: 'CLIENTE',
      nombre: cl1.nombre,
    });

    const cl2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Dos Ajeno',
        email: `cliente2.cancel.${Date.now()}@sodix.pe`,
        telefono: `922${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente2Id = cl2.id;
    tokenCliente2 = await tokenService.signToken({
      sub: cliente2Id,
      email: cl2.email,
      rol: 'CLIENTE',
      nombre: cl2.nombre,
    });

    // 4. Crear Reserva Dentro de Plazo (48h futuro)
    const fechaDentroPlazo = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const finDentroPlazo = new Date(fechaDentroPlazo.getTime() + 30 * 60 * 1000);

    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaDentroPlazo,
        fecha_hora_fin: finDentroPlazo,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaDentroPlazoId = r1.id;

    const p1 = await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaDentroPlazoId,
        monto_abono: '40.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_dentro_plazo_123',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pagoDentroPlazoId = p1.id;

    // 5. Crear Reserva Fuera de Plazo (30 min futuro)
    const fechaFueraPlazo = new Date(Date.now() + 30 * 60 * 1000);
    const finFueraPlazo = new Date(fechaFueraPlazo.getTime() + 30 * 60 * 1000);

    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaFueraPlazo,
        fecha_hora_fin: finFueraPlazo,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaFueraPlazoId = r2.id;

    const p2 = await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaFueraPlazoId,
        monto_abono: '40.00',
        saldo_pendiente: '0.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_fuera_plazo_456',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pagoFueraPlazoId = p2.id;

    // 6. Crear Reserva COMPLETADA (inmutable)
    const fechaPasada = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const finPasada = new Date(fechaPasada.getTime() + 30 * 60 * 1000);

    const r3 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaPasada,
        fecha_hora_fin: finPasada,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'COMPLETADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaCompletadaId = r3.id;
  });

  afterAll(async () => {
    if (db) {
      await db
        .deleteFrom('pagos')
        .where('id', 'in', [pagoDentroPlazoId, pagoFueraPlazoId])
        .execute();
      await db
        .deleteFrom('reservas')
        .where('id', 'in', [reservaDentroPlazoId, reservaFueraPlazoId, reservaCompletadaId])
        .execute();
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroId, cliente1Id, cliente2Id]).execute();
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. IDOR: Cliente 2 intenta cancelar la reserva de Cliente 1 → 403 Forbidden', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaDentroPlazoId}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente2}`]);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NO_AUTORIZADO');
  });

  it('2. Cancelación fuera de plazo (<2h): Rechaza con 400 y mantiene reserva CONFIRMADA (CU-02 paso 3, RN-05)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaFueraPlazoId}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FUERA_DE_PLAZO_CANCELACION');

    const reservaDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaFueraPlazoId)
      .executeTakeFirstOrThrow();
    expect(reservaDb.estado).toBe('CONFIRMADA');
  });

  it('3. Inmutabilidad (RN-07): Intento de cancelar cita COMPLETADA es rechazado con 400 RESERVA_INMUTABLE', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaCompletadaId}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('RESERVA_INMUTABLE');
  });

  it('4. Cancelación dentro de plazo dispara reembolso automático en pasarela (CU-08, RN-14)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaDentroPlazoId}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('CANCELADA');
    expect(res.body.reembolso).toBeDefined();
    expect(res.body.reembolso.aplicado).toBe(true);

    // Verificar en BD que la reserva cambió a CANCELADA
    const reservaDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaDentroPlazoId)
      .executeTakeFirstOrThrow();
    expect(reservaDb.estado).toBe('CANCELADA');

    // Verificar en BD que el pago cambió a REEMBOLSADO
    const pagoDb = await db
      .selectFrom('pagos')
      .select('estado')
      .where('id', '=', pagoDentroPlazoId)
      .executeTakeFirstOrThrow();
    expect(pagoDb.estado).toBe('REEMBOLSADO');
  });

  it('5. Reintento sobre reserva ya cancelada retorna estado CANCELADA sin duplicar reembolso', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaDentroPlazoId}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('CANCELADA');
    expect(res.body.mensaje).toContain('ya se encuentra cancelada');
  });
});
