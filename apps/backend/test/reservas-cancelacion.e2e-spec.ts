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

describe('T-051: POST /api/reservas/:id/cancelar Integration Tests (PostgreSQL Real)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;

  let cliente1Id: string;
  let tokenCliente1: string;

  let cliente2Id: string;
  let tokenCliente2: string;

  let reservaValidaId: string;
  let pagoValidoId: string;

  let reservaFueraPlazoId: string;
  let pagoFueraPlazoId: string;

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
        nombre: 'Corte y Barba Deluxe T-051',
        descripcion: 'Servicio premium con navaja y vapor ozono',
        duracion_minutos: 30,
        precio: '50.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero con perfil y horarios
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Carlos Barbero T-051 CI',
        email: `peluquero_ci_t051_${Date.now()}@sodix.com`,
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
        especialidad: 'Master Barber',
      })
      .execute();

    for (let dia = 0; dia <= 6; dia++) {
      await db
        .insertInto('horarios_laborales')
        .values({
          peluquero_id: peluqueroId,
          dia_semana: dia,
          hora_inicio: '08:00',
          hora_fin: '20:00',
        })
        .execute();
    }

    // 3. Crear Cliente 1 y Cliente 2
    const cli1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Uno Cancelacion T-051 CI',
        email: `cliente_ci_t051_${Date.now()}@barberiasodix.com`,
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

    const cli2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Dos Ajeno T-051 CI',
        email: `cliente2_ci_t051_${Date.now()}@barberiasodix.com`,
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

    // 4. Crear Reserva 1 (a 48 horas a futuro a las 10:00 AM, DENTRO de plazo)
    const fechaInicioValida = new Date(Date.now() + 48 * 60 * 60 * 1000);
    fechaInicioValida.setHours(10, 0, 0, 0);
    const fechaFinValida = new Date(fechaInicioValida.getTime() + 30 * 60 * 1000);

    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaInicioValida,
        fecha_hora_fin: fechaFinValida,
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaValidaId = r1.id;

    const p1 = await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaValidaId,
        monto_abono: '25.00',
        saldo_pendiente: '25.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_mock_t051_ci',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pagoValidoId = p1.id;

    // 5. Crear Reserva 2 (a 30 minutos a futuro, FUERA de plazo)
    const fechaInicioCercana = new Date(Date.now() + 30 * 60 * 1000);
    const fechaFinCercana = new Date(fechaInicioCercana.getTime() + 30 * 60 * 1000);

    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaInicioCercana,
        fecha_hora_fin: fechaFinCercana,
        precio_snapshot: '50.00',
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
        monto_abono: '25.00',
        saldo_pendiente: '25.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_mock_fuera_plazo_ci',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pagoFueraPlazoId = p2.id;
  });

  afterAll(async () => {
    if (db) {
      await db
        .deleteFrom('pagos')
        .where('id', 'in', [pagoValidoId, pagoFueraPlazoId])
        .execute();
      await db
        .deleteFrom('reservas')
        .where('id', 'in', [reservaValidaId, reservaFueraPlazoId])
        .execute();
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('perfiles_peluquero').where('usuario_id', '=', peluqueroId).execute();
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroId, cliente1Id, cliente2Id]).execute();
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. IDOR: Cliente 2 intenta cancelar la reserva de Cliente 1 -> 403 Forbidden (NO_AUTORIZADO)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaValidaId}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente2}`]);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NO_AUTORIZADO');
  });

  it('2. Fuera de plazo (menos de 2 horas): Rechaza con 400 FUERA_DE_PLAZO_CANCELACION y mantiene CONFIRMADA', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaFueraPlazoId}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FUERA_DE_PLAZO_CANCELACION');
    expect(res.body.error.message).toContain('Para cambios de último momento');

    const reservaDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaFueraPlazoId)
      .executeTakeFirst();
    expect(reservaDb?.estado).toBe('CONFIRMADA');
  });

  it('3. Cancela reserva sin pago o pendiente -> 200 OK y pasa a CANCELADA', async () => {
    // Crear reserva PENDIENTE_PAGO sin pago
    const inicio = new Date(Date.now() + 96 * 60 * 60 * 1000);
    const fin = new Date(inicio.getTime() + 30 * 60 * 1000);
    const rTemp = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio,
        fecha_hora_fin: fin,
        precio_snapshot: '50.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${rTemp.id}/cancelar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('CANCELADA');
    expect(res.body.reembolso).toBeNull();

    await db.deleteFrom('reservas').where('id', '=', rTemp.id).execute();
  });
});
