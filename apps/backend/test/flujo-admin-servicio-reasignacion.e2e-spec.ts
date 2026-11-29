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

describe('T-094: E2E Administrador Crea Servicio y Reasigna Reserva (Casos de Uso CU-04 y CU-05)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let adminId: string;
  let tokenAdmin: string;

  let peluqueroAId: string;
  let peluqueroBId: string;
  let tokenPeluquero: string;

  let clienteId: string;
  let cliente2Id: string;
  let tokenCliente: string;

  let servicioCreadoId: string;
  let reservaId: string;
  let reservaConflictoId: string;

  const fechaCitaStr = '2026-11-05';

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

    // 1. Crear Administrador
    const adm = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin CU04 CU05',
        email: `admin.cu04.${Date.now()}@sodix.pe`,
        telefono: `999${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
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
      nombre: adm.nombre,
    });

    // 2. Crear Peluquero A y Peluquero B
    const pelA = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero A Reasig',
        email: `barbero.a.reasig.${Date.now()}@sodix.pe`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroAId = pelA.id;

    const pelB = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero B Reasig',
        email: `barbero.b.reasig.${Date.now()}@sodix.pe`,
        telefono: `988${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroBId = pelB.id;

    tokenPeluquero = await tokenService.signToken({
      sub: peluqueroAId,
      email: pelA.email,
      rol: 'PELUQUERO',
      nombre: pelA.nombre,
    });

    // Horarios laborales para ambos barberos
    for (const pId of [peluqueroAId, peluqueroBId]) {
      for (let d = 0; d < 7; d++) {
        await db
          .insertInto('horarios_laborales')
          .values({
            peluquero_id: pId,
            dia_semana: d,
            hora_inicio: '08:00',
            hora_fin: '20:00',
          })
          .execute();
      }
    }

    // 3. Crear Cliente 1
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Reasig',
        email: `cliente.reasig.${Date.now()}@sodix.pe`,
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

    // 4. Crear Cliente 2
    const cli2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente 2 Reasig',
        email: `cliente2.reasig.${Date.now()}@sodix.pe`,
        telefono: `912${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente2Id = cli2.id;
  });

  afterAll(async () => {
    if (reservaId || reservaConflictoId) {
      await db
        .deleteFrom('reservas')
        .where('id', 'in', [reservaId, reservaConflictoId].filter(Boolean))
        .execute();
    }
    if (servicioCreadoId) {
      await db.deleteFrom('servicios').where('id', '=', servicioCreadoId).execute();
    }
    if (peluqueroAId || peluqueroBId) {
      await db
        .deleteFrom('horarios_laborales')
        .where('peluquero_id', 'in', [peluqueroAId, peluqueroBId])
        .execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroAId, peluqueroBId]).execute();
    }
    if (adminId) {
      await db.deleteFrom('usuarios').where('id', '=', adminId).execute();
    }
    if (clienteId) {
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (cliente2Id) {
      await db.deleteFrom('usuarios').where('id', '=', cliente2Id).execute();
    }
    await app.close();
    await db.destroy();
  });

  it('1. CU-04: Administrador crea un nuevo servicio activo en el catálogo', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/admin/servicios')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
      .send({
        nombre: 'Corte Degradado Navaja CU-04',
        descripcion: 'Corte moderno con degradado fino',
        duracionMinutos: 45,
        precio: '55.00',
        activo: true,
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.nombre).toBe('Corte Degradado Navaja CU-04');
    expect(res.body.duracion_minutos).toBe(45);
    servicioCreadoId = res.body.id;

    // Verificar que aparece de inmediato en el catálogo de clientes
    const catalogoRes = await request(app.getHttpServer()).get('/api/servicios');
    expect(catalogoRes.status).toBe(200);
    const encontrado = catalogoRes.body.find((s: any) => s.id === servicioCreadoId);
    expect(encontrado).toBeDefined();
    expect(encontrado.precio).toBe('55.00');
  });

  it('2. CU-05: Administrador reasigna una reserva a otro peluquero disponible', async () => {
    // Crear reserva asignada a Peluquero A para las 10:00
    const inicio = new Date(`${fechaCitaStr}T10:00:00Z`);
    const fin = new Date(inicio.getTime() + 45 * 60 * 1000);

    const r = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroAId,
        servicio_id: servicioCreadoId,
        fecha_hora_inicio: inicio,
        fecha_hora_fin: fin,
        precio_snapshot: '55.00',
        duracion_snapshot_minutos: 45,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaId = r.id;

    // Admin reasigna la reserva a Peluquero B
    const reasigRes = await request(app.getHttpServer())
      .post(`/api/admin/reservas/${reservaId}/reasignar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
      .send({
        peluqueroId: peluqueroBId,
      });

    expect(reasigRes.status).toBe(201);
    expect(reasigRes.body.peluqueroId).toBe(peluqueroBId);

    // Confirmar en la base de datos que el peluquero asignado es Peluquero B
    const reservaDb = await db
      .selectFrom('reservas')
      .select('peluquero_id')
      .where('id', '=', reservaId)
      .executeTakeFirstOrThrow();
    expect(reservaDb.peluquero_id).toBe(peluqueroBId);
  });

  it('3. Validación anti-solapamiento (RN-01, RN-02): Bloquea reasignación si el nuevo peluquero ya tiene cita', async () => {
    // Peluquero B ya tiene reservaId a las 10:00 (reasignada en el paso anterior).
    // Ahora creamos una cita para Peluquero A exactamente en ese mismo horario (10:00).
    const inicio = new Date(`${fechaCitaStr}T10:00:00Z`);
    const fin = new Date(inicio.getTime() + 45 * 60 * 1000);

    const rConflicto = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente2Id,
        peluquero_id: peluqueroAId,
        servicio_id: servicioCreadoId,
        fecha_hora_inicio: inicio,
        fecha_hora_fin: fin,
        precio_snapshot: '55.00',
        duracion_snapshot_minutos: 45,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaConflictoId = rConflicto.id;

    // Intentar reasignar rConflicto (a las 10:00) hacia Peluquero B (que ya tiene reservaId a las 10:00)
    const reasigConflictoRes = await request(app.getHttpServer())
      .post(`/api/admin/reservas/${reservaConflictoId}/reasignar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`])
      .send({
        peluqueroId: peluqueroBId,
      });

    expect(reasigConflictoRes.status).toBe(409);
    expect(reasigConflictoRes.body.error.code).toBe('PELUQUERO_NO_DISPONIBLE');
  });

  it('4. Control de acceso: Clientes y peluqueros reciben 403 Forbidden en endpoints admin', async () => {
    // Cliente intenta crear servicio
    const resCli = await request(app.getHttpServer())
      .post('/api/admin/servicios')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        nombre: 'Corte Ilegal',
        duracionMinutos: 30,
        precio: '20.00',
      });
    expect(resCli.status).toBe(403);

    // Peluquero intenta reasignar reserva de admin
    const resPel = await request(app.getHttpServer())
      .post(`/api/admin/reservas/${reservaId}/reasignar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero}`])
      .send({
        peluqueroId: peluqueroAId,
      });
    expect(resPel.status).toBe(403);
  });
});
