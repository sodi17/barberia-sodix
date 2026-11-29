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

describe('T-040: EXCLUDE CONSTRAINT & HORARIO_NO_DISPONIBLE Real E2E Tests', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;
  let cliente1Id: string;
  let cliente2Id: string;

  let tokenCliente2: string;
  let miercolesFuturo: string;
  const reservasCreadasIds: string[] = [];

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

    // Calcular próximo miércoles (día 3)
    const d = new Date();
    const diasHastaMiercoles = (3 + 7 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + diasHastaMiercoles);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    miercolesFuturo = `${yr}-${mo}-${da}`;

    // 1. Crear servicio de prueba (30 min)
    const servRes = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Concurrencia T040',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    servicioId = servRes.id;

    // 2. Crear peluquero de prueba con horario miércoles
    const pelRes = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Concurrencia T040',
        email: `peluquero-t040-${Date.now()}@test.com`,
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = pelRes.id;

    await db
      .insertInto('horarios_laborales')
      .values({
        peluquero_id: peluqueroId,
        dia_semana: 3, // Miércoles
        hora_inicio: '09:00',
        hora_fin: '18:00',
      })
      .execute();

    // 3. Crear Cliente 1 y Cliente 2
    const cli1Res = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente 1 T040',
        email: `cliente1-t040-${Date.now()}@test.com`,
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    cliente1Id = cli1Res.id;

    const cli2Res = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente 2 T040',
        email: `cliente2-t040-${Date.now()}@test.com`,
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    cliente2Id = cli2Res.id;

    tokenCliente2 = await tokenService.signToken({
      sub: cliente2Id,
      email: 'cliente2@test.com',
      rol: 'CLIENTE',
    });
  });

  afterAll(async () => {
    // Limpieza de datos de prueba
    if (reservasCreadasIds.length > 0) {
      await db
        .deleteFrom('reservas')
        .where('id', 'in', reservasCreadasIds)
        .execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }
    if (peluqueroId) {
      await db
        .deleteFrom('horarios_laborales')
        .where('peluquero_id', '=', peluqueroId)
        .execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (cliente1Id) {
      await db.deleteFrom('usuarios').where('id', '=', cliente1Id).execute();
    }
    if (cliente2Id) {
      await db.deleteFrom('usuarios').where('id', '=', cliente2Id).execute();
    }

    await db.destroy();
    await app.close();
  });

  it('translates 23P01 EXCLUDE CONSTRAINT collision to 409 Conflict with code HORARIO_NO_DISPONIBLE', async () => {
    const inicio = new Date(`${miercolesFuturo}T10:00:00.000Z`);
    const fin = new Date(`${miercolesFuturo}T10:30:00.000Z`);

    // 1. Simular reserva CONFIRMADA existente por el Cliente 1
    const reservaPrevia = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio,
        fecha_hora_fin: fin,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    reservasCreadasIds.push(reservaPrevia.id);

    // 2. Cliente 2 intenta reservar ese mismo horario exacto
    const res = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente2}`])
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio: inicio.toISOString(),
      });

    // 3. Confirmar que el backend captura el 23P01 y devuelve 409 con formato HORARIO_NO_DISPONIBLE
    expect(res.status).toBe(409);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe('HORARIO_NO_DISPONIBLE');
    expect(res.body.error.message).toBe(
      'Ese horario se acaba de ocupar. Elige otro para continuar.',
    );
  });
});
