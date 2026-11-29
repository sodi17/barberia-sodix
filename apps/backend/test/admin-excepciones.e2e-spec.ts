import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import type { Kysely } from 'kysely';
import { AppModule } from '../src/app.module';
import { DATABASE_CONNECTION } from '../src/database/kysely.provider';
import type { Database } from '../src/database/schema';
import { TokenService } from '../src/auth/token.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';

describe('T-062: Admin Excepciones E2E Tests (GET / POST / DELETE /api/admin/excepciones, F-33)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let adminId: string;
  let peluqueroId: string;
  let clienteId: string;

  let tokenAdmin: string;
  let tokenPeluquero: string;
  let tokenCliente: string;

  const testSuffix = `t062_${Date.now()}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();

    db = moduleFixture.get<Kysely<Database>>(DATABASE_CONNECTION);
    tokenService = moduleFixture.get<TokenService>(TokenService);

    // 1. Crear Administrador de prueba
    const adminUser = await db
      .insertInto('usuarios')
      .values({
        email: `admin_${testSuffix}@sodix.pe`,
        password_hash: 'hashed_admin_password',
        nombre: 'Admin Excepciones',
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    adminId = adminUser.id;

    // 2. Crear Peluquero de prueba con perfil
    const peluqueroUser = await db
      .insertInto('usuarios')
      .values({
        email: `peluquero_${testSuffix}@sodix.pe`,
        password_hash: 'hashed_barber_password',
        nombre: 'Peluquero Test Excepciones',
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = peluqueroUser.id;

    await db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluqueroId,
        especialidad: 'Cortes & Barba',
      })
      .execute();

    // 3. Crear Cliente de prueba
    const clienteUser = await db
      .insertInto('usuarios')
      .values({
        email: `cliente_${testSuffix}@sodix.pe`,
        password_hash: 'hashed_cliente_password',
        nombre: 'Cliente Test Excepciones',
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteId = clienteUser.id;

    // Generar tokens JWT
    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: adminUser.email,
      rol: 'ADMINISTRADOR',
    });

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroId,
      email: peluqueroUser.email,
      rol: 'PELUQUERO',
    });

    tokenCliente = await tokenService.signToken({
      sub: clienteId,
      email: clienteUser.email,
      rol: 'CLIENTE',
    });
  });

  afterAll(async () => {
    // Limpieza
    await db.deleteFrom('excepciones_horario').where('motivo', 'like', `%${testSuffix}%`).execute();
    await db.deleteFrom('perfiles_peluquero').where('usuario_id', '=', peluqueroId).execute();
    await db.deleteFrom('usuarios').where('id', 'in', [adminId, peluqueroId, clienteId]).execute();
    await app.close();
  });

  describe('1. Control de Acceso y RBAC (401 / 403)', () => {
    it('1.1 GET /api/admin/excepciones returns 401 unauthenticated and 403 for non-admin', async () => {
      const resUnauth = await request(app.getHttpServer()).get('/api/admin/excepciones');
      expect(resUnauth.status).toBe(401);

      const resCliente = await request(app.getHttpServer())
        .get('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);
      expect(resCliente.status).toBe(403);

      const resPeluquero = await request(app.getHttpServer())
        .get('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`]);
      expect(resPeluquero.status).toBe(403);
    });

    it('1.2 POST /api/admin/excepciones returns 403 for CLIENTE / PELUQUERO', async () => {
      const resCliente = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
        .send({
          fecha: '2026-12-25',
          tipo: 'CIERRE',
        });
      expect(resCliente.status).toBe(403);
    });
  });

  describe('2. POST /api/admin/excepciones (Creación Global vs Peluquero)', () => {
    it('2.1 Creates GLOBAL exception (peluqueroId: null) for entire shop (Feriado Global)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          peluqueroId: null,
          fecha: '2026-12-25',
          tipo: 'CIERRE',
          motivo: `Navidad ${testSuffix}`,
        });

      expect(res.status).toBe(201);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].peluquero_id).toBeNull();
      expect(res.body[0].fecha).toContain('2026-12-25');
      expect(res.body[0].tipo).toBe('CIERRE');
    });

    it('2.2 Creates exception for a specific barber (peluqueroId: UUID)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          peluqueroId,
          fecha: '2026-11-15',
          tipo: 'CIERRE',
          motivo: `Permiso Personal ${testSuffix}`,
        });

      expect(res.status).toBe(201);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0].peluquero_id).toBe(peluqueroId);
      expect(res.body[0].fecha).toContain('2026-11-15');
    });

    it('2.3 Creates multi-day date range exceptions', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          peluqueroId,
          fecha: '2026-10-01',
          fechaFin: '2026-10-03',
          tipo: 'CIERRE',
          motivo: `Vacaciones ${testSuffix}`,
        });

      expect(res.status).toBe(201);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(3); // 01, 02, 03
    });

    it('2.4 Rejects invalid exception payload with 400', async () => {
      // fechaFin anterior a fecha
      const res1 = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          fecha: '2026-10-10',
          fechaFin: '2026-10-05',
          tipo: 'CIERRE',
        });
      expect(res1.status).toBe(400);

      // HORARIO_ESPECIAL sin horas
      const res2 = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          fecha: '2026-10-10',
          tipo: 'HORARIO_ESPECIAL',
        });
      expect(res2.status).toBe(400);
    });

    it('2.5 Returns 404 when peluqueroId does not exist', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          peluqueroId: '00000000-0000-0000-0000-000000000000',
          fecha: '2026-10-10',
          tipo: 'CIERRE',
        });
      expect(res.status).toBe(404);
    });
  });

  describe('3. GET & DELETE /api/admin/excepciones', () => {
    it('3.1 Lists all exceptions with joined barber names when not global', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);

      const navidad = res.body.find((e: any) => e.motivo === `Navidad ${testSuffix}`);
      const permiso = res.body.find((e: any) => e.motivo === `Permiso Personal ${testSuffix}`);

      expect(navidad).toBeDefined();
      expect(navidad.peluquero_id).toBeNull();
      expect(navidad.peluquero_nombre).toBeNull();

      expect(permiso).toBeDefined();
      expect(permiso.peluquero_id).toBe(peluqueroId);
      expect(permiso.peluquero_nombre).toBe('Peluquero Test Excepciones');
    });

    it('3.2 Deletes an exception by ID', async () => {
      // Crear una excepción para borrar
      const resCreate = await request(app.getHttpServer())
        .post('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          peluqueroId: null,
          fecha: '2026-11-20',
          tipo: 'CIERRE',
          motivo: `Para Borrar ${testSuffix}`,
        });

      const excId = resCreate.body[0].id;

      const resDel = await request(app.getHttpServer())
        .delete(`/api/admin/excepciones/${excId}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(resDel.status).toBe(200);

      // Confirmar que ya no existe
      const resCheck = await request(app.getHttpServer())
        .get('/api/admin/excepciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      const found = resCheck.body.find((e: any) => e.id === excId);
      expect(found).toBeUndefined();
    });
  });
});
