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

describe('T-073: Admin Configuración (GET/PATCH /api/admin/configuracion, F-41, F-42, RN-13-bis)', () => {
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

    // 1. Admin
    const adm = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin Config T073',
        email: `admin_t073_${now}@sodix.pe`,
        password_hash: '$2b$10$fakehashforadmintest',
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    adminId = adm.id;

    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: `admin_t073_${now}@sodix.pe`,
      rol: 'ADMINISTRADOR',
      nombre: 'Admin Config T073',
    });

    // 2. Peluquero
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test T073',
        email: `peluquero_t073_${now}@sodix.pe`,
        password_hash: '$2b$10$fakehashforpeluquerotest',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroId,
      email: `peluquero_t073_${now}@sodix.pe`,
      rol: 'PELUQUERO',
      nombre: 'Peluquero Test T073',
    });

    // 3. Cliente
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test T073',
        email: `cliente_t073_${now}@sodix.pe`,
        password_hash: '$2b$10$fakehashforclientetest',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = cli.id;

    tokenCliente = await tokenService.signToken({
      sub: clienteId,
      email: `cliente_t073_${now}@sodix.pe`,
      rol: 'CLIENTE',
      nombre: 'Cliente Test T073',
    });
  });

  afterAll(async () => {
    try {
      // Restore default configuration values
      await db
        .insertInto('configuracion')
        .values([
          { clave: 'tipo_abono', valor: 'PORCENTAJE' },
          { clave: 'porcentaje_abono', valor: '100' },
          { clave: 'monto_fijo_abono', valor: '20.00' },
          { clave: 'anticipacion_minima_horas', valor: '1' },
          { clave: 'horizonte_maximo_dias', valor: '60' },
          { clave: 'limite_cancelacion_horas', valor: '2' },
          { clave: 'ventana_reserva_temporal_minutos', valor: '10' },
          { clave: 'permitir_pago_en_local_reserva_manual', valor: 'true' },
        ])
        .onConflict((oc) => oc.column('clave').doUpdateSet((eb) => ({ valor: eb.ref('excluded.valor') })))
        .execute();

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
    it('Rechaza GET y PATCH /api/admin/configuracion si no está autenticado (401)', async () => {
      const resGet = await request(app.getHttpServer()).get('/api/admin/configuracion');
      expect(resGet.status).toBe(401);

      const resPatch = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .send({ porcentajeAbono: 50 });
      expect(resPatch.status).toBe(401);
    });

    it('Rechaza GET y PATCH /api/admin/configuracion si es CLIENTE o PELUQUERO (403)', async () => {
      const resCli = await request(app.getHttpServer())
        .get('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);
      expect(resCli.status).toBe(403);

      const resPel = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`])
        .send({ porcentajeAbono: 50 });
      expect(resPel.status).toBe(403);
    });
  });

  describe('GET y PATCH /api/admin/configuracion', () => {
    it('GET /api/admin/configuracion retorna el objeto tipado con todas las claves', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('tipoAbono');
      expect(typeof res.body.porcentajeAbono).toBe('number');
      expect(typeof res.body.montoFijoAbono).toBe('number');
      expect(typeof res.body.anticipacionMinimaHoras).toBe('number');
      expect(typeof res.body.horizonteMaximoDias).toBe('number');
      expect(typeof res.body.limiteCancelacionHoras).toBe('number');
      expect(typeof res.body.ventanaReservaTemporalMinutos).toBe('number');
      expect(typeof res.body.permitirPagoEnLocalReservaManual).toBe('boolean');
    });

    it('PATCH actualiza correctamente porcentaje_abono dentro de rango (0-100)', async () => {
      const patchRes = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          tipoAbono: 'PORCENTAJE',
          porcentajeAbono: 50,
        });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.tipoAbono).toBe('PORCENTAJE');
      expect(patchRes.body.porcentajeAbono).toBe(50);

      // Verify GET returns updated value
      const getRes = await request(app.getHttpServer())
        .get('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);
      expect(getRes.body.porcentajeAbono).toBe(50);
    });

    it('PATCH actualiza correctamente tipo_abono a MONTO_FIJO con monto_fijo_abono', async () => {
      const patchRes = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({
          tipoAbono: 'MONTO_FIJO',
          montoFijoAbono: 25.0,
        });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.tipoAbono).toBe('MONTO_FIJO');
      expect(patchRes.body.montoFijoAbono).toBe(25.0);
    });

    it('Rechaza porcentaje_abono > 100 con 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ porcentajeAbono: 150 });

      expect(res.status).toBe(400);
    });

    it('Rechaza porcentaje_abono < 0 con 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ porcentajeAbono: -10 });

      expect(res.status).toBe(400);
    });

    it('Rechaza monto_fijo_abono < 0 con 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ montoFijoAbono: -5 });

      expect(res.status).toBe(400);
    });

    it('Rechaza anticipacionMinimaHoras < 0 con 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/admin/configuracion')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
        .send({ anticipacionMinimaHoras: -1 });

      expect(res.status).toBe(400);
    });
  });
});
