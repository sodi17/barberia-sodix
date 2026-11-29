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

describe('T-057: Admin Servicios (GET / POST /api/admin/servicios)', () => {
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

  let servicioActivoId: string;
  let servicioInactivoId: string;
  let servicioCreadoId: string | null = null;

  beforeAll(async () => {
    pool = new Pool({
      connectionString:
        process.env.DATABASE_URL ||
        'postgresql://postgres:postgres@localhost:5432/barberia_sodix',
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

    // 1. Crear usuario Administrador de prueba
    const adm = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin Test T057',
        email: `admin_t057_${Date.now()}_${Math.random()}@sodix.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    adminId = adm.id;

    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: adm.email,
      rol: 'ADMINISTRADOR',
    });

    // 2. Crear usuario Cliente de prueba
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test T057',
        email: `cliente_t057_${Date.now()}_${Math.random()}@sodix.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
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
    });

    // 3. Crear usuario Peluquero de prueba
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test T057',
        email: `peluquero_t057_${Date.now()}_${Math.random()}@sodix.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroId,
      email: pel.email,
      rol: 'PELUQUERO',
    });

    // 4. Crear servicios base (uno activo y uno inactivo)
    const srvActivo = await db
      .insertInto('servicios')
      .values({
        nombre: `Corte Activo T057 ${Date.now()}`,
        descripcion: 'Corte clásico activo para pruebas',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioActivoId = srvActivo.id;

    const srvInactivo = await db
      .insertInto('servicios')
      .values({
        nombre: `Tratamiento Inactivo T057 ${Date.now()}`,
        descripcion: 'Tratamiento deshabilitado temporalmente',
        duracion_minutos: 60,
        precio: '90.00',
        activo: false,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioInactivoId = srvInactivo.id;
  });

  afterAll(async () => {
    // Limpieza de datos de prueba
    if (servicioCreadoId) {
      await db.deleteFrom('servicios').where('id', '=', servicioCreadoId).execute();
    }
    if (servicioActivoId) {
      await db.deleteFrom('servicios').where('id', '=', servicioActivoId).execute();
    }
    if (servicioInactivoId) {
      await db.deleteFrom('servicios').where('id', '=', servicioInactivoId).execute();
    }
    if (adminId) {
      await db.deleteFrom('usuarios').where('id', '=', adminId).execute();
    }
    if (clienteId) {
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (peluqueroId) {
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }

    await app.close();
    await pool.end();
  });

  describe('GET /api/admin/servicios', () => {
    it('1. Retorna TODOS los servicios (activos e inactivos) con rol ADMINISTRADOR', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);

      const ids = res.body.map((s: any) => s.id);
      expect(ids).toContain(servicioActivoId);
      expect(ids).toContain(servicioInactivoId);

      const inactivo = res.body.find((s: any) => s.id === servicioInactivoId);
      expect(inactivo).toBeDefined();
      expect(inactivo.activo).toBe(false);
    });

    it('2. Endpoint público GET /api/servicios solo retorna activos y excluye inactivos', async () => {
      const res = await request(app.getHttpServer()).get('/api/servicios');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);

      const ids = res.body.map((s: any) => s.id);
      expect(ids).toContain(servicioActivoId);
      expect(ids).not.toContain(servicioInactivoId);
    });

    it('3. GET /api/admin/servicios con rol CLIENTE -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('4. GET /api/admin/servicios con rol PELUQUERO -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`]);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('5. GET /api/admin/servicios sin autenticación -> 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer()).get('/api/admin/servicios');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('POST /api/admin/servicios', () => {
    it('6. Crea un nuevo servicio exitosamente con rol ADMINISTRADOR', async () => {
      const payload = {
        nombre: 'Corte Degradado Royal Admin',
        descripcion: 'Corte degradado con perfilado de navaja y toalla caliente',
        duracionMinutos: 45,
        precio: 55.0,
        activo: true,
      };

      const res = await request(app.getHttpServer())
        .post('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.nombre).toBe(payload.nombre);
      expect(res.body.descripcion).toBe(payload.descripcion);
      expect(res.body.duracion_minutos).toBe(45);
      expect(Number(res.body.precio)).toBe(55);
      expect(res.body.activo).toBe(true);

      servicioCreadoId = res.body.id;

      // Verificar en PostgreSQL
      const dbRow = await db
        .selectFrom('servicios')
        .selectAll()
        .where('id', '=', servicioCreadoId!)
        .executeTakeFirst();

      expect(dbRow).toBeDefined();
      expect(dbRow?.nombre).toBe(payload.nombre);

      // Comprobar que aparece inmediatamente en el catálogo público
      const catalogoPublico = await request(app.getHttpServer()).get('/api/servicios');
      expect(catalogoPublico.status).toBe(200);
      const publicIds = catalogoPublico.body.map((s: any) => s.id);
      expect(publicIds).toContain(servicioCreadoId);
    });

    it('7. POST /api/admin/servicios con rol CLIENTE -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
        .send({
          nombre: 'Intento Cliente',
          duracionMinutos: 30,
          precio: 30,
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('8. POST /api/admin/servicios con rol PELUQUERO -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`])
        .send({
          nombre: 'Intento Peluquero',
          duracionMinutos: 30,
          precio: 30,
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('9. Rechaza servicio con nombre muy corto (<2 caracteres) -> 400 VALIDATION_ERROR', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'A',
          duracionMinutos: 30,
          precio: 35,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('10. Rechaza servicio con duración inválida (<=0 o no entera) -> 400 VALIDATION_ERROR', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Corte Duracion Invalida',
          duracionMinutos: 0,
          precio: 35,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('11. Rechaza servicio con precio negativo o cero -> 400 VALIDATION_ERROR', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Corte Precio Negativo',
          duracionMinutos: 30,
          precio: -10,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/admin/servicios/:id (T-058, F-30)', () => {
    it('12. Edita campos de un servicio exitosamente con rol ADMINISTRADOR', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/admin/servicios/${servicioActivoId}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Corte Activo Editado',
          precio: 48.5,
          duracionMinutos: 35,
          descripcion: 'Nueva descripción editada',
        });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(servicioActivoId);
      expect(res.body.nombre).toBe('Corte Activo Editado');
      expect(Number(res.body.precio)).toBe(48.5);
      expect(res.body.duracion_minutos).toBe(35);
      expect(res.body.descripcion).toBe('Nueva descripción editada');

      // Comprobar en PostgreSQL
      const dbRow = await db
        .selectFrom('servicios')
        .selectAll()
        .where('id', '=', servicioActivoId)
        .executeTakeFirst();
      expect(dbRow?.nombre).toBe('Corte Activo Editado');
      expect(Number(dbRow?.precio)).toBe(48.5);
    });

    it('13. Inmutabilidad de snapshot (RN-09): Al editar el precio del servicio, las reservas históricas mantienen su precio_snapshot original', async () => {
      // 1. Crear servicio y reserva histórica con precio_snapshot = 50.00
      const srvSnapshot = await db
        .insertInto('servicios')
        .values({
          nombre: `Servicio Snapshot ${Date.now()}`,
          descripcion: 'Prueba de inmutabilidad RN-09',
          duracion_minutos: 30,
          precio: '50.00',
          activo: true,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      const ahora = new Date();
      const fin = new Date(ahora.getTime() + 30 * 60000);

      const reserva = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluqueroId,
          servicio_id: srvSnapshot.id,
          fecha_hora_inicio: ahora,
          fecha_hora_fin: fin,
          precio_snapshot: '50.00',
          duracion_snapshot_minutos: 30,
          estado: 'COMPLETADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      // 2. Editar el precio del servicio a 85.00
      const editRes = await request(app.getHttpServer())
        .patch(`/api/admin/servicios/${srvSnapshot.id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          precio: 85.0,
        });

      expect(editRes.status).toBe(200);
      expect(Number(editRes.body.precio)).toBe(85.0);

      // 3. Verificar que la reserva histórica mantiene su precio_snapshot = 50.00 original
      const reservaDb = await db
        .selectFrom('reservas')
        .selectAll()
        .where('id', '=', reserva.id)
        .executeTakeFirst();

      expect(reservaDb).toBeDefined();
      expect(Number(reservaDb?.precio_snapshot)).toBe(50.0);
      expect(Number(reservaDb?.precio_snapshot)).not.toBe(85.0);

      // Limpieza
      await db.deleteFrom('reservas').where('id', '=', reserva.id).execute();
      await db.deleteFrom('servicios').where('id', '=', srvSnapshot.id).execute();
    });

    it('14. PATCH /api/admin/servicios/:id con rol CLIENTE -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/admin/servicios/${servicioActivoId}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
        .send({
          nombre: 'Hack intento',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('15. PATCH /api/admin/servicios/:id con UUID inexistente -> 404 SERVICIO_NO_ENCONTRADO', async () => {
      const randomUuid = 'a0000000-0000-0000-0000-000000000000';
      const res = await request(app.getHttpServer())
        .patch(`/api/admin/servicios/${randomUuid}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          nombre: 'Inexistente',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SERVICIO_NO_ENCONTRADO');
    });
  });

  describe('POST /api/admin/servicios/:id/desactivar (T-058, RN-08)', () => {
    it('16. Desactiva servicio lógicamente (activo = false, nunca DELETE)', async () => {
      const srvParaDesactivar = await db
        .insertInto('servicios')
        .values({
          nombre: `Servicio Para Desactivar ${Date.now()}`,
          duracion_minutos: 30,
          precio: '35.00',
          activo: true,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      const res = await request(app.getHttpServer())
        .post(`/api/admin/servicios/${srvParaDesactivar.id}/desactivar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(201);
      expect(res.body.id).toBe(srvParaDesactivar.id);
      expect(res.body.activo).toBe(false);

      // Confirmar en PostgreSQL que la fila SIGUE EXISTIENDO (no fue borrada con DELETE)
      const rowDb = await db
        .selectFrom('servicios')
        .selectAll()
        .where('id', '=', srvParaDesactivar.id)
        .executeTakeFirst();

      expect(rowDb).toBeDefined();
      expect(rowDb?.id).toBe(srvParaDesactivar.id);
      expect(rowDb?.activo).toBe(false);

      // Confirmar que ya NO aparece en el catálogo público
      const publicRes = await request(app.getHttpServer()).get('/api/servicios');
      const publicIds = publicRes.body.map((s: any) => s.id);
      expect(publicIds).not.toContain(srvParaDesactivar.id);

      // Confirmar que SÍ aparece en el listado de admin
      const adminRes = await request(app.getHttpServer())
        .get('/api/admin/servicios')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);
      const adminIds = adminRes.body.map((s: any) => s.id);
      expect(adminIds).toContain(srvParaDesactivar.id);

      // Limpieza
      await db.deleteFrom('servicios').where('id', '=', srvParaDesactivar.id).execute();
    });

    it('17. POST /api/admin/servicios/:id/desactivar con rol PELUQUERO -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/admin/servicios/${servicioActivoId}/desactivar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`]);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('18. POST /api/admin/servicios/:id/desactivar con UUID inexistente -> 404 SERVICIO_NO_ENCONTRADO', async () => {
      const randomUuid = 'a0000000-0000-0000-0000-000000000000';
      const res = await request(app.getHttpServer())
        .post(`/api/admin/servicios/${randomUuid}/desactivar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SERVICIO_NO_ENCONTRADO');
    });
  });
});
