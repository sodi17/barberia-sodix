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

describe('T-072: Admin Reportes (GET /api/admin/reportes, F-37)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let pool: Pool;
  let tokenService: TokenService;

  let tokenAdmin: string;
  let tokenCliente: string;
  let tokenPeluquero: string;

  let adminId: string;
  let clienteId: string;
  let peluqueroId: string;
  let serviceId: string;

  beforeAll(async () => {
    pool = new Pool({
      connectionString:
        process.env.DATABASE_URL ||
        'postgresql://postgres:postgrespassword@localhost:5432/barberia_sodix',
    });

    db = new Kysely<Database>({
      dialect: new PostgresDialect({ pool }),
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();

    tokenService = app.get(TokenService);

    const now = Date.now();

    // 1. Crear Administrador
    const adm = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin Reportes T072',
        email: `admin_t072_${now}@sodix.pe`,
        password_hash: '$2b$10$fakehashforadmintest',
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    adminId = adm.id;

    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: `admin_t072_${now}@sodix.pe`,
      rol: 'ADMINISTRADOR',
      nombre: 'Admin Reportes T072',
    });

    // 2. Crear Peluquero
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test T072',
        email: `peluquero_t072_${now}@sodix.pe`,
        password_hash: '$2b$10$fakehashforpeluquerotest',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroId,
      email: `peluquero_t072_${now}@sodix.pe`,
      rol: 'PELUQUERO',
      nombre: 'Peluquero Test T072',
    });

    // 3. Crear Cliente
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test T072',
        email: `cliente_t072_${now}@sodix.pe`,
        password_hash: '$2b$10$fakehashforclientetest',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = cli.id;

    tokenCliente = await tokenService.signToken({
      sub: clienteId,
      email: `cliente_t072_${now}@sodix.pe`,
      rol: 'CLIENTE',
      nombre: 'Cliente Test T072',
    });

    // 4. Crear Servicio
    const srv = await db
      .insertInto('servicios')
      .values({
        nombre: `Corte E2E T072 ${now}`,
        descripcion: 'Servicio para reporte e2e',
        precio: '40.00',
        duracion_minutos: 30,
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    serviceId = srv.id;
  });

  afterAll(async () => {
    try {
      if (serviceId) {
        await db.deleteFrom('servicios').where('id', '=', serviceId).execute();
      }
      const ids = [adminId, peluqueroId, clienteId].filter(Boolean);
      if (ids.length > 0) {
        await db.deleteFrom('usuarios').where('id', 'in', ids).execute();
      }
    } catch {
      // ignore
    }
    if (app) await app.close();
    if (pool) await pool.end();
  });

  describe('Control de Acceso y RBAC', () => {
    it('Rechaza GET /api/admin/reportes si no está autenticado (401)', async () => {
      const res = await request(app.getHttpServer()).get(
        '/api/admin/reportes?desde=2026-09-01&hasta=2026-09-30',
      );
      expect(res.status).toBe(401);
    });

    it('Rechaza GET /api/admin/reportes si el usuario tiene rol CLIENTE (403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/reportes?desde=2026-09-01&hasta=2026-09-30')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);
      expect(res.status).toBe(403);
    });

    it('Rechaza GET /api/admin/reportes si el usuario tiene rol PELUQUERO (403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/reportes?desde=2026-09-01&hasta=2026-09-30')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`]);
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/admin/reportes (F-37 / T-072)', () => {
    it('Permite al ADMINISTRADOR obtener los 4 bloques del reporte y los KPIs consolidados', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/reportes?desde=2026-09-01&hasta=2026-09-30&agrupacion=dia')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('desde', '2026-09-01');
      expect(res.body).toHaveProperty('hasta', '2026-09-30');
      expect(res.body).toHaveProperty('kpis');
      expect(res.body.kpis).toHaveProperty('totalCitas');
      expect(res.body.kpis).toHaveProperty('ingresosEstimados');
      expect(res.body.kpis).toHaveProperty('tasaNoShow');
      expect(res.body.kpis).toHaveProperty('ocupacionPromedio');

      expect(res.body).toHaveProperty('citasPorPeriodo');
      expect(res.body).toHaveProperty('serviciosMasSolicitados');
      expect(res.body).toHaveProperty('tasaNoShow');
      expect(res.body).toHaveProperty('ocupacionPeluqueros');
    });

    it('Rechaza si no se proporcionan las fechas desde o hasta (400)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/reportes')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(400);
    });
  });
});
