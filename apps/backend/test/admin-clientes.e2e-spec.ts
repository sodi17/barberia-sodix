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

describe('T-069: Admin Clientes (GET / POST /api/admin/clientes)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let pool: Pool;
  let tokenService: TokenService;

  let tokenAdmin: string;
  let tokenCliente: string;
  let tokenPeluquero: string;

  let adminId: string;
  let clienteId1: string;
  let clienteId2: string;
  let peluqueroId: string;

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

    // 1. Crear usuario Administrador
    const adm = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin Test T069',
        email: `admin_t069_${Date.now()}@sodix.pe`,
        password_hash: '$2b$10$fakehashforadmintest',
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    adminId = adm.id;

    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: 'admin_t069@sodix.pe',
      rol: 'ADMINISTRADOR',
      nombre: 'Admin Test T069',
    });

    // 2. Crear usuario Peluquero
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test T069',
        email: `peluquero_t069_${Date.now()}@sodix.pe`,
        password_hash: '$2b$10$fakehashforpeltest',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroId,
      email: 'peluquero_t069@sodix.pe',
      rol: 'PELUQUERO',
      nombre: 'Peluquero Test T069',
    });

    // 3. Crear Cliente 1 (Activo)
    const cli1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Uno T069',
        email: `cliente1_t069_${Date.now()}@sodix.pe`,
        telefono: `999${Date.now().toString().slice(-6)}`,
        password_hash: '$2b$10$fakehashforclitest',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId1 = cli1.id;

    // 4. Crear Cliente 2 (Inactivo)
    const cli2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Dos Inactivo T069',
        email: `cliente2_t069_${Date.now()}@sodix.pe`,
        telefono: `988${Date.now().toString().slice(-6)}`,
        password_hash: '$2b$10$fakehashforclitest',
        rol: 'CLIENTE',
        activo: false,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId2 = cli2.id;

    tokenCliente = await tokenService.signToken({
      sub: clienteId1,
      email: 'cliente1_t069@sodix.pe',
      rol: 'CLIENTE',
      nombre: 'Cliente Uno T069',
    });
  });

  afterAll(async () => {
    // Limpieza
    try {
      const ids = [adminId, peluqueroId, clienteId1, clienteId2].filter(Boolean);
      if (ids.length > 0) {
        await db.deleteFrom('usuarios').where('id', 'in', ids).execute();
      }
    } catch {
      // ignore
    }
    if (app) await app.close();
    if (pool) await pool.end();
  });

  describe('Seguridad y Control de Acceso (RBAC)', () => {
    it('Rechaza GET /api/admin/clientes si no está autenticado (401)', async () => {
      const res = await request(app.getHttpServer()).get('/api/admin/clientes');
      expect(res.status).toBe(401);
    });

    it('Rechaza GET /api/admin/clientes si el rol es CLIENTE (403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/clientes')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);
      expect(res.status).toBe(403);
    });

    it('Rechaza GET /api/admin/clientes si el rol es PELUQUERO (403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/clientes')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`]);
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/admin/clientes (F-38 / T-069)', () => {
    it('Permite al ADMINISTRADOR listar los clientes con métricas resumen', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/clientes')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('clientes');
      expect(res.body).toHaveProperty('total');
      expect(res.body).toHaveProperty('resumen');
      expect(res.body.resumen).toHaveProperty('total');
      expect(res.body.resumen).toHaveProperty('activos');
      expect(res.body.resumen).toHaveProperty('inactivos');

      const ids = res.body.clientes.map((c: any) => c.id);
      expect(ids).toContain(clienteId1);
      expect(ids).toContain(clienteId2);
      expect(ids).not.toContain(adminId);
      expect(ids).not.toContain(peluqueroId);
    });

    it('Filtra clientes por estado=ACTIVOS', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/clientes?estado=ACTIVOS')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      const ids = res.body.clientes.map((c: any) => c.id);
      expect(ids).toContain(clienteId1);
      expect(ids).not.toContain(clienteId2);
    });

    it('Filtra clientes por estado=INACTIVOS', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/clientes?estado=INACTIVOS')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      const ids = res.body.clientes.map((c: any) => c.id);
      expect(ids).toContain(clienteId2);
      expect(ids).not.toContain(clienteId1);
    });

    it('Filtra clientes por búsqueda textual', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/clientes?busqueda=Cliente Uno T069')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      expect(res.body.clientes.length).toBe(1);
      expect(res.body.clientes[0].id).toBe(clienteId1);
    });
  });

  describe('POST /api/admin/clientes/:id/desactivar y /activar (F-38 / RN-08)', () => {
    it('Desactiva un cliente activo exitosamente (activo=false)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/admin/clientes/${clienteId1}/desactivar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(201);
      expect(res.body.id).toBe(clienteId1);
      expect(res.body.activo).toBe(false);

      const dbUser = await db.selectFrom('usuarios').select('activo').where('id', '=', clienteId1).executeTakeFirst();
      expect(dbUser?.activo).toBe(false);
    });

    it('Reactiva el cliente previamente desactivado (activo=true)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/admin/clientes/${clienteId1}/activar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(201);
      expect(res.body.id).toBe(clienteId1);
      expect(res.body.activo).toBe(true);

      const dbUser = await db.selectFrom('usuarios').select('activo').where('id', '=', clienteId1).executeTakeFirst();
      expect(dbUser?.activo).toBe(true);
    });

    it('Retorna 404 si el usuario no existe o no tiene rol CLIENTE', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/admin/clientes/${adminId}/desactivar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(404);
    });
  });
});
