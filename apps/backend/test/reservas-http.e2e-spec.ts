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

describe('T-036: POST /api/reservas HTTP E2E Tests', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;
  let clienteId: string;
  let adminId: string;

  let tokenCliente: string;
  let tokenPeluquero: string;
  let tokenAdmin: string;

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
    app.use(cookieParser());
    await app.init();

    tokenService = app.get(TokenService);

    // Calcular próximo lunes localmente
    const d = new Date();
    const diasHastaLunes = (1 + 7 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + diasHastaLunes);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    lunesFuturo = `${yr}-${mo}-${da}`;

    // 1. Crear Servicio de prueba (30 min, S/ 40.00)
    const srv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte HTTP Reservas T-036',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    servicioId = srv.id;

    // 2. Crear Peluquero
    const p1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero HTTP T-036',
        email: 'peluquero_http_t036@test.com',
        telefono: '977777701',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = p1.id;

    // 3. Crear Cliente
    const c1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente HTTP T-036',
        email: 'cliente_http_t036@test.com',
        telefono: '977777702',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = c1.id;

    // 4. Crear Admin
    const a1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin HTTP T-036',
        email: 'admin_http_t036@test.com',
        telefono: '977777703',
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    adminId = a1.id;

    // 5. Horario laboral Peluquero (09:00 - 18:00)
    await db
      .insertInto('horarios_laborales')
      .values({
        peluquero_id: peluqueroId,
        dia_semana: 1,
        hora_inicio: '09:00:00',
        hora_fin: '18:00:00',
      })
      .execute();

    // 6. Generar JWT tokens para cada rol
    tokenCliente = await tokenService.signToken({
      sub: clienteId,
      email: 'cliente_http_t036@test.com',
      rol: 'CLIENTE',
    });

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroId,
      email: 'peluquero_http_t036@test.com',
      rol: 'PELUQUERO',
    });

    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: 'admin_http_t036@test.com',
      rol: 'ADMINISTRADOR',
    });
  });

  afterAll(async () => {
    // 7. Limpieza total de los datos de prueba
    if (peluqueroId) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('reservas').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (clienteId) {
      await db.deleteFrom('reservas').where('cliente_id', '=', clienteId).execute();
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (adminId) {
      await db.deleteFrom('usuarios').where('id', '=', adminId).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }

    await db.destroy();
    await app.close();
  });

  it('1. Reserva válida logueado como CLIENTE -> 201 Created y confirma que expiraEn es coherente', async () => {
    const fechaHoraInicio = `${lunesFuturo}T10:00:00.000Z`;

    const res = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio,
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body).toHaveProperty('clienteId', clienteId);
    expect(res.body).toHaveProperty('peluqueroId', peluqueroId);
    expect(res.body).toHaveProperty('servicioId', servicioId);
    expect(res.body).toHaveProperty('estado', 'PENDIENTE_PAGO');
    expect(res.body).toHaveProperty('precioSnapshot', '40.00');
    expect(res.body).toHaveProperty('duracionSnapshotMinutos', 30);
    expect(res.body).toHaveProperty('expiraEn');

    // expiraEn debe ser aprox createdAt + 10 minutos (entre 9 y 11 minutos después de ahora)
    const createdAtMs = new Date(res.body.createdAt).getTime();
    const expiraEnMs = new Date(res.body.expiraEn).getTime();
    const diffMinutos = (expiraEnMs - createdAtMs) / (60 * 1000);
    expect(diffMinutos).toBeCloseTo(10, 0);

    // Limpiar reserva creada
    await db.deleteFrom('reservas').where('id', '=', res.body.id).execute();
  });

  it('2. Intento de mandar cliente_id o clienteId extra en el body -> 400 VALIDATION_ERROR (.strict()) y siempre protegido contra IDOR', async () => {
    const fechaHoraInicio = `${lunesFuturo}T10:00:00.000Z`;
    const otroClienteId = '00000000-0000-0000-0000-000000000000';

    const res = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio,
        clienteId: otroClienteId, // Campo extra no permitido
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('3. Sin sesión (sin cookie de autenticación) -> 401 Unauthorized', async () => {
    const fechaHoraInicio = `${lunesFuturo}T10:00:00.000Z`;

    const res = await request(app.getHttpServer())
      .post('/api/reservas')
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio,
      });

    expect(res.status).toBe(401);
  });

  it('4. Con sesión de PELUQUERO -> 403 Forbidden (solo CLIENTE puede crear reservas por este endpoint)', async () => {
    const fechaHoraInicio = `${lunesFuturo}T10:00:00.000Z`;

    const res = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`])
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio,
      });

    expect(res.status).toBe(403);
  });

  it('5. Con sesión de ADMINISTRADOR -> 403 Forbidden (el admin usará /api/admin/reservas en F-35)', async () => {
    const fechaHoraInicio = `${lunesFuturo}T10:00:00.000Z`;

    const res = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio,
      });

    expect(res.status).toBe(403);
  });
});
