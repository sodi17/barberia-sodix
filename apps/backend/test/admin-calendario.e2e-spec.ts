import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import type { Kysely } from 'kysely';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import { DATABASE_CONNECTION } from '../src/database/kysely.provider';
import type { Database } from '../src/database/schema';
import { TokenService } from '../src/auth/token.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-063: Admin Calendario E2E Tests (GET /api/admin/calendario, F-36)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let adminId: string;
  let peluquero1Id: string;
  let peluquero2Id: string;
  let clienteId: string;
  let servicioId: string;

  let reservaP1Id: string;
  let reservaP2Id: string;

  let tokenAdmin: string;
  let tokenPeluquero: string;
  let tokenCliente: string;

  const testSuffix = `t063_${Date.now()}`;
  const targetMonday = '2026-11-09';
  const targetSunday = '2026-11-15';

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
        nombre: 'Admin Calendario',
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'ADMINISTRADOR',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    adminId = adminUser.id;

    // 2. Crear 2 Peluqueros de prueba
    const pel1 = await db
      .insertInto('usuarios')
      .values({
        email: `pel1_${testSuffix}@sodix.pe`,
        password_hash: 'hashed_barber_password',
        nombre: `Peluquero 1 ${testSuffix}`,
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluquero1Id = pel1.id;

    await db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluquero1Id,
        especialidad: 'Cortes Clásicos',
        bio: 'Bio Peluquero 1',
      })
      .execute();

    const pel2 = await db
      .insertInto('usuarios')
      .values({
        email: `pel2_${testSuffix}@sodix.pe`,
        password_hash: 'hashed_barber_password',
        nombre: `Peluquero 2 ${testSuffix}`,
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluquero2Id = pel2.id;

    await db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluquero2Id,
        especialidad: 'Barbas & Diseños',
        bio: 'Bio Peluquero 2',
      })
      .execute();

    // 3. Crear Cliente de prueba
    const cli = await db
      .insertInto('usuarios')
      .values({
        email: `cliente_${testSuffix}@gmail.com`,
        password_hash: 'hashed_client_password',
        nombre: 'Cliente Calendario',
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteId = cli.id;

    // 4. Crear Servicio de prueba
    const srv = await db
      .insertInto('servicios')
      .values({
        nombre: `Corte T063 ${testSuffix}`,
        descripcion: 'Servicio para test T-063',
        duracion_minutos: 30,
        precio: '40.00' as any,
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = srv.id;

    // 5. Crear 2 Reservas en la semana objetivo para ambos peluqueros
    const res1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluquero1Id,
        servicio_id: servicioId,
        fecha_hora_inicio: new Date(`${targetMonday}T10:00:00-05:00`),
        fecha_hora_fin: new Date(`${targetMonday}T10:30:00-05:00`),
        precio_snapshot: '40.00' as any,
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaP1Id = res1.id;

    await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaP1Id,
        monto_abono: '20.00' as any,
        saldo_pendiente: '20.00' as any,
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
      })
      .execute();

    const res2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluquero2Id,
        servicio_id: servicioId,
        fecha_hora_inicio: new Date(`${targetMonday}T11:00:00-05:00`),
        fecha_hora_fin: new Date(`${targetMonday}T11:30:00-05:00`),
        precio_snapshot: '40.00' as any,
        duracion_snapshot_minutos: 30,
        estado: 'COMPLETADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaP2Id = res2.id;

    // 6. Generar Tokens
    tokenAdmin = await tokenService.signToken({
      sub: adminId,
      email: adminUser.email,
      rol: 'ADMINISTRADOR',
    });

    tokenPeluquero = await tokenService.signToken({
      sub: peluquero1Id,
      email: pel1.email,
      rol: 'PELUQUERO',
    });

    tokenCliente = await tokenService.signToken({
      sub: clienteId,
      email: cli.email,
      rol: 'CLIENTE',
    });
  });

  afterAll(async () => {
    // Limpieza
    await db.deleteFrom('pagos').where('reserva_id', 'in', [reservaP1Id, reservaP2Id]).execute();
    await db.deleteFrom('reservas').where('id', 'in', [reservaP1Id, reservaP2Id]).execute();
    await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    await db.deleteFrom('perfiles_peluquero').where('usuario_id', 'in', [peluquero1Id, peluquero2Id]).execute();
    await db.deleteFrom('usuarios').where('id', 'in', [adminId, peluquero1Id, peluquero2Id, clienteId]).execute();

    await app.close();
  });

  describe('1. Control de Acceso y Roles (RBAC)', () => {
    it('1.1 GET /api/admin/calendario sin token -> 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer()).get('/api/admin/calendario');
      expect(res.status).toBe(401);
    });

    it('1.2 GET /api/admin/calendario con rol CLIENTE -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/calendario')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenCliente}`);
      expect(res.status).toBe(403);
    });

    it('1.3 GET /api/admin/calendario con rol PELUQUERO -> 403 Forbidden (exclusivo de admin)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/calendario')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenPeluquero}`);
      expect(res.status).toBe(403);
    });
  });

  describe('2. Consulta del Calendario General como ADMINISTRADOR', () => {
    it('2.1 GET /api/admin/calendario?desde=&hasta= -> Retorna reservas de ambos peluqueros', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/admin/calendario?desde=${targetMonday}&hasta=${targetSunday}`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body.fechaInicio).toBe(targetMonday);
      expect(res.body.fechaFin).toBe(targetSunday);

      // Peluqueros
      const p1 = res.body.peluqueros.find((p: any) => p.id === peluquero1Id);
      const p2 = res.body.peluqueros.find((p: any) => p.id === peluquero2Id);
      expect(p1).toBeDefined();
      expect(p2).toBeDefined();

      // Reservas
      const r1 = res.body.reservas.find((r: any) => r.id === reservaP1Id);
      const r2 = res.body.reservas.find((r: any) => r.id === reservaP2Id);
      expect(r1).toBeDefined();
      expect(r1.peluqueroId).toBe(peluquero1Id);
      expect(r1.clienteNombre).toBe('Cliente Calendario');
      expect(r1.pago).toBeDefined();
      expect(r1.pago.montoAbono).toBe(20);

      expect(r2).toBeDefined();
      expect(r2.peluqueroId).toBe(peluquero2Id);
      expect(r2.estado).toBe('COMPLETADA');

      // Resumen métricas
      expect(res.body.resumen).toBeDefined();
      expect(res.body.resumen.totalReservas).toBeGreaterThanOrEqual(2);
      expect(res.body.resumen.ingresosTotales).toBeGreaterThanOrEqual(80);
    });

    it('2.2 GET /api/admin/calendario?fecha=2026-11-11&vista=semana -> Resuelve rango de semana correctamente', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/admin/calendario?fecha=2026-11-11&vista=semana`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body.fechaInicio).toBe(targetMonday);
      expect(res.body.fechaFin).toBe(targetSunday);
      expect(res.body.vista).toBe('semana');
    });

    it('2.3 GET /api/admin/calendario?peluqueroId=... -> Filtra solo citas del peluquero indicado', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/admin/calendario?desde=${targetMonday}&hasta=${targetSunday}&peluqueroId=${peluquero1Id}`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`);

      expect(res.status).toBe(200);
      const r1 = res.body.reservas.find((r: any) => r.id === reservaP1Id);
      const r2 = res.body.reservas.find((r: any) => r.id === reservaP2Id);

      expect(r1).toBeDefined();
      expect(r2).toBeUndefined(); // Peluquero 2 no debe estar en la lista de reservas
    });
  });
});
