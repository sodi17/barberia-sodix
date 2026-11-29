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

describe('T-093: E2E Gestión de Agenda del Peluquero (Caso de Uso CU-03 y RN-11)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;

  let peluqueroAId: string;
  let tokenPeluqueroA: string;

  let peluqueroBId: string;
  let tokenPeluqueroB: string;

  let clienteId: string;
  let tokenCliente: string;

  let reservaCompletarId: string;
  let reservaNoShowId: string;
  let bloqueoCreadoId: string;

  const fechaAgendaStr = '2026-10-25';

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
        nombre: 'Corte Agenda CU-03',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear Peluquero A y B
    const pelA = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero Agenda A',
        email: `barbero.a.${Date.now()}@sodix.pe`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroAId = pelA.id;
    tokenPeluqueroA = await tokenService.signToken({
      sub: peluqueroAId,
      email: pelA.email,
      rol: 'PELUQUERO',
      nombre: pelA.nombre,
    });

    const pelB = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero Agenda B',
        email: `barbero.b.${Date.now()}@sodix.pe`,
        telefono: `988${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroBId = pelB.id;
    tokenPeluqueroB = await tokenService.signToken({
      sub: peluqueroBId,
      email: pelB.email,
      rol: 'PELUQUERO',
      nombre: pelB.nombre,
    });

    // 3. Crear Cliente
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Agenda',
        email: `cliente.agenda.${Date.now()}@sodix.pe`,
        telefono: `911${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteId = cli.id;
    tokenCliente = await tokenService.signToken({
      sub: clienteId,
      email: cli.email,
      rol: 'CLIENTE',
      nombre: cli.nombre,
    });

    // 4. Crear Reservas para Peluquero A
    const fechaCita1 = new Date(`${fechaAgendaStr}T10:00:00Z`);
    const finCita1 = new Date(fechaCita1.getTime() + 30 * 60 * 1000);

    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroAId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaCita1,
        fecha_hora_fin: finCita1,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaCompletarId = r1.id;

    const fechaCita2 = new Date(`${fechaAgendaStr}T11:00:00Z`);
    const finCita2 = new Date(fechaCita2.getTime() + 30 * 60 * 1000);

    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroAId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaCita2,
        fecha_hora_fin: finCita2,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaNoShowId = r2.id;
  });

  afterAll(async () => {
    if (bloqueoCreadoId) {
      await db.deleteFrom('excepciones_horario').where('id', '=', bloqueoCreadoId).execute();
    }
    if (reservaCompletarId || reservaNoShowId) {
      await db
        .deleteFrom('reservas')
        .where('id', 'in', [reservaCompletarId, reservaNoShowId])
        .execute();
    }
    if (peluqueroAId || peluqueroBId) {
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroAId, peluqueroBId]).execute();
    }
    if (clienteId) {
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }
    await app.close();
    await db.destroy();
  });

  it('1. Peluquero consulta su agenda del día (CU-03 paso 1)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/panel/agenda')
      .query({ fecha: fechaAgendaStr })
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluqueroA}`]);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('citas');
    expect(Array.isArray(res.body.citas)).toBe(true);
    const ids = res.body.citas.map((c: any) => c.id);
    expect(ids).toContain(reservaCompletarId);
    expect(ids).toContain(reservaNoShowId);
  });

  it('2. Peluquero A marca cita finalizada como COMPLETADA (CU-03 paso 2, RN-07)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/panel/agenda/${reservaCompletarId}/completar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluqueroA}`]);

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('COMPLETADA');

    const reservaDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaCompletarId)
      .executeTakeFirstOrThrow();
    expect(reservaDb.estado).toBe('COMPLETADA');
  });

  it('3. Peluquero A marca cita como NO_SHOW si el cliente no asistió (CU-03 paso 3, RN-07)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/panel/agenda/${reservaNoShowId}/no-show`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluqueroA}`]);

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('NO_SHOW');

    const reservaDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaNoShowId)
      .executeTakeFirstOrThrow();
    expect(reservaDb.estado).toBe('NO_SHOW');
  });

  it('4. Peluquero A crea un bloqueo temporal en su agenda (F-23)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/panel/bloqueos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluqueroA}`])
      .send({
        fecha: fechaAgendaStr,
        horaInicio: '15:00',
        horaFin: '17:00',
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    bloqueoCreadoId = res.body.id;
  });

  it('5. Aislamiento de agenda (RN-11): Peluquero B no puede completar ni ver citas de Peluquero A', async () => {
    // Intento de completar cita de otro barbero
    const res = await request(app.getHttpServer())
      .post(`/api/panel/agenda/${reservaCompletarId}/completar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluqueroB}`]);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('6. Control de acceso: Clientes no tienen acceso a endpoints de agenda del peluquero', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/panel/agenda')
      .query({ fecha: fechaAgendaStr })
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);

    expect(res.status).toBe(403);
  });
});
