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
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-050: GET /api/reservas/:id E2E Integration Tests (PostgreSQL Real)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;

  let cliente1Id: string;
  let tokenCliente1: string;

  let cliente2Id: string;
  let tokenCliente2: string;

  let reservaConPagoId: string;
  let reservaSinPagoId: string;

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

    tokenService = app.get(TokenService);

    // 1. Crear servicio
    const serv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Ejecutivo T-050',
        descripcion: 'Corte premium con perfilado y toalla caliente',
        duracion_minutos: 45,
        precio: '50.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero con perfil
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Estilista Master T-050',
        email: `master_t050_${Date.now()}@sodix.com`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    await db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluqueroId,
        especialidad: 'Tijera Clásica y Barba',
        bio: 'Experto barbero',
      })
      .execute();

    // 3. Crear Cliente 1 (Dueño)
    const cli1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Dueno T-050',
        email: `dueno_t050_${Date.now()}@sodix.com`,
        telefono: `988${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente1Id = cli1.id;

    tokenCliente1 = await tokenService.signToken({
      sub: cliente1Id,
      email: cli1.email,
      rol: 'CLIENTE',
    });

    // 4. Crear Cliente 2 (Atacante / Usuario no autorizado)
    const cli2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Ajeno T-050',
        email: `ajeno_t050_${Date.now()}@sodix.com`,
        telefono: `989${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente2Id = cli2.id;

    tokenCliente2 = await tokenService.signToken({
      sub: cliente2Id,
      email: cli2.email,
      rol: 'CLIENTE',
    });

    // 5. Crear Reserva 1 (Cliente 1 con Pago Aprobado)
    const inicio1 = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const fin1 = new Date(inicio1.getTime() + 45 * 60 * 1000);
    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio1,
        fecha_hora_fin: fin1,
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 45,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaConPagoId = r1.id;

    await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaConPagoId,
        monto_abono: '25.00',
        saldo_pendiente: '25.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_t050_pago_real',
      })
      .execute();

    // 6. Crear Reserva 2 (Cliente 1 en PENDIENTE_PAGO sin pago registrado aún)
    const inicio2 = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const fin2 = new Date(inicio2.getTime() + 45 * 60 * 1000);
    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio2,
        fecha_hora_fin: fin2,
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 45,
        estado: 'PENDIENTE_PAGO',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaSinPagoId = r2.id;
  });

  afterAll(async () => {
    if (db) {
      await db
        .deleteFrom('pagos')
        .where('reserva_id', 'in', [reservaConPagoId, reservaSinPagoId])
        .execute();
      await db
        .deleteFrom('reservas')
        .where('id', 'in', [reservaConPagoId, reservaSinPagoId])
        .execute();
      await db.deleteFrom('perfiles_peluquero').where('usuario_id', '=', peluqueroId).execute();
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroId, cliente1Id, cliente2Id]).execute();
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. Requiere autenticación (401 si no hay cookie)', async () => {
    const res = await request(app.getHttpServer()).get(`/api/reservas/${reservaConPagoId}`);
    expect(res.status).toBe(401);
  });

  it('2. Dueño real accede a su detalle -> 200 OK con datos completos de servicio, peluquero y pago', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/reservas/${reservaConPagoId}`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(reservaConPagoId);
    expect(res.body.estado).toBe('CONFIRMADA');
    expect(res.body.precioSnapshot).toBe('50.00');
    expect(res.body.duracionSnapshotMinutos).toBe(45);

    // Servicio
    expect(res.body.servicio.nombre).toBe('Corte Ejecutivo T-050');
    expect(res.body.servicio.descripcion).toBe('Corte premium con perfilado y toalla caliente');

    // Peluquero
    expect(res.body.peluquero.nombre).toBe('Estilista Master T-050');
    expect(res.body.peluquero.especialidad).toBe('Tijera Clásica y Barba');

    // Pago (F-17)
    expect(res.body.pago).toBeDefined();
    expect(res.body.pago.estado).toBe('APROBADO');
    expect(res.body.pago.montoAbono).toBe('25.00');
    expect(res.body.pago.saldoPendiente).toBe('25.00');
    expect(res.body.pago.medioPago).toBe('TARJETA');
    expect(res.body.pago.culqiChargeId).toBe('chr_test_t050_pago_real');
  });

  it('3. OTRO cliente intenta acceder al mismo :id -> 403 Forbidden sin filtrar datos en la respuesta', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/reservas/${reservaConPagoId}`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente2}`]);

    expect(res.status).toBe(403);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe('NO_AUTORIZADO');
    expect(res.body.error.message).toBe('No tienes permiso para ver esta reserva.');

    // Validar que NO se fugue ningún dato
    expect(res.body.id).toBeUndefined();
    expect(res.body.servicio).toBeUndefined();
    expect(res.body.peluquero).toBeUndefined();
    expect(res.body.pago).toBeUndefined();
  });

  it('4. Consulta de reserva inexistente -> 404 Not Found', async () => {
    const randomUuid = '00000000-0000-0000-0000-000000000000';
    const res = await request(app.getHttpServer())
      .get(`/api/reservas/${randomUuid}`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RESERVA_NO_ENCONTRADA');
  });

  it('5. Reserva sin pago registrado -> 200 OK con pago = null', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/reservas/${reservaSinPagoId}`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(reservaSinPagoId);
    expect(res.body.estado).toBe('PENDIENTE_PAGO');
    expect(res.body.pago).toBeNull();
  });
});
