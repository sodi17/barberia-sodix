import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('GET /api/disponibilidad HTTP E2E Tests (T-033)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;

  let servicioId: string;
  let peluqueroId: string;
  let peluquero2Id: string;
  let lunesFuturo: string;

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
    await app.init();

    // Calcular próximo lunes
    const d = new Date();
    const diasHastaLunes = (1 + 7 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + diasHastaLunes);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    lunesFuturo = `${yr}-${mo}-${da}`;

    // Crear Servicio de prueba (30 min)
    const srv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte HTTP Test T-033',
        duracion_minutos: 30,
        precio: '45.00',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    servicioId = srv.id;

    // Crear Peluquero 1
    const p1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero HTTP 1',
        email: 'peluquero_http1@test.com',
        telefono: '944444441',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = p1.id;

    // Crear Peluquero 2
    const p2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero HTTP 2',
        email: 'peluquero_http2@test.com',
        telefono: '944444442',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluquero2Id = p2.id;

    // Horarios Lunes
    // Peluquero 1: 09:00 - 13:00 y 14:00 - 18:00
    await db
      .insertInto('horarios_laborales')
      .values([
        {
          peluquero_id: peluqueroId,
          dia_semana: 1,
          hora_inicio: '09:00:00',
          hora_fin: '13:00:00',
        },
        {
          peluquero_id: peluqueroId,
          dia_semana: 1,
          hora_inicio: '14:00:00',
          hora_fin: '18:00:00',
        },
        {
          peluquero_id: peluquero2Id,
          dia_semana: 1,
          hora_inicio: '10:00:00',
          hora_fin: '15:00:00',
        },
      ])
      .execute();
  });

  afterAll(async () => {
    if (peluqueroId) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (peluquero2Id) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluquero2Id).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluquero2Id).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }

    await db.destroy();
    await app.close();
  });

  it('1. GET /api/disponibilidad con peluqueroId -> 200 y shape correcto para peluquero específico', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId,
        fecha: lunesFuturo,
        peluqueroId,
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('fecha', lunesFuturo);
    expect(res.body).toHaveProperty('servicioId', servicioId);
    expect(res.body).toHaveProperty('peluqueroId', peluqueroId);
    expect(Array.isArray(res.body.bloques)).toBe(true);
    expect(res.body.bloques.length).toBeGreaterThan(0);

    const primerBloque = res.body.bloques[0];
    expect(primerBloque).toHaveProperty('horaInicio', '09:00');
    expect(primerBloque).toHaveProperty('horaFin', '09:30');
    expect(primerBloque.peluquerosDisponibles).toEqual([peluqueroId]);
  });

  it('2. GET /api/disponibilidad sin peluqueroId -> 200 y shape correcto agregado (peluqueroId: null)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId,
        fecha: lunesFuturo,
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('fecha', lunesFuturo);
    expect(res.body).toHaveProperty('servicioId', servicioId);
    expect(res.body).toHaveProperty('peluqueroId', null);
    expect(Array.isArray(res.body.bloques)).toBe(true);

    // A las 09:00 solo peluquero 1 está libre
    const slot0900 = res.body.bloques.find((b: any) => b.horaInicio === '09:00');
    expect(slot0900).toBeDefined();
    expect(slot0900.peluquerosDisponibles).toContain(peluqueroId);
    expect(slot0900.peluquerosDisponibles).not.toContain(peluquero2Id);

    // A las 10:00 ambos peluqueros están libres
    const slot1000 = res.body.bloques.find((b: any) => b.horaInicio === '10:00');
    expect(slot1000).toBeDefined();
    expect(slot1000.peluquerosDisponibles).toContain(peluqueroId);
    expect(slot1000.peluquerosDisponibles).toContain(peluquero2Id);
  });

  it('3. GET /api/disponibilidad con servicioId inexistente -> 404 Not Found (no un 500)', async () => {
    const idInexistente = '00000000-0000-0000-0000-000000000000';
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId: idInexistente,
        fecha: lunesFuturo,
      });

    expect(res.status).toBe(404);
    expect(res.body.message).toContain('El servicio solicitado no existe');
  });

  it('4. GET /api/disponibilidad con fecha en formato inválido -> 400 VALIDATION_ERROR', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId,
        fecha: '2026/09/01', // Formato con barras en vez de guiones
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.some((d: any) => d.field === 'fecha')).toBe(true);
  });

  it('5. GET /api/disponibilidad con servicioId no UUID -> 400 VALIDATION_ERROR', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId: 'id-no-valido',
        fecha: lunesFuturo,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.some((d: any) => d.field === 'servicioId')).toBe(true);
  });
});
