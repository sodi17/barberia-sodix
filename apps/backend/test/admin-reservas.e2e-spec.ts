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

describe('T-065: Admin Reservas E2E Tests (GET /api/admin/reservas, F-34)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let adminId: string;
  let peluquero1Id: string;
  let peluquero2Id: string;
  let clienteId: string;
  let servicio1Id: string;
  let servicio2Id: string;

  let reserva1Id: string;
  let reserva2Id: string;

  let tokenAdmin: string;
  let tokenPeluquero: string;
  let tokenCliente: string;

  const testSuffix = `t065_${Date.now()}`;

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
        nombre: 'Admin Reservas Test',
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
        nombre: `Peluquero Alfa ${testSuffix}`,
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluquero1Id = pel1.id;

    const pel2 = await db
      .insertInto('usuarios')
      .values({
        email: `pel2_${testSuffix}@sodix.pe`,
        password_hash: 'hashed_barber_password',
        nombre: `Peluquero Beta ${testSuffix}`,
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluquero2Id = pel2.id;

    // 3. Crear Cliente de prueba
    const cli = await db
      .insertInto('usuarios')
      .values({
        email: `cliente_${testSuffix}@sodix.pe`,
        password_hash: 'hashed_client_password',
        nombre: `Cliente Reservas ${testSuffix}`,
        telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteId = cli.id;

    // 4. Crear 2 Servicios de prueba
    const srv1 = await db
      .insertInto('servicios')
      .values({
        nombre: `Corte Master ${testSuffix}`,
        descripcion: 'Corte completo',
        precio: '60.00',
        duracion_minutos: 45,
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicio1Id = srv1.id;

    const srv2 = await db
      .insertInto('servicios')
      .values({
        nombre: `Afeitado Real ${testSuffix}`,
        descripcion: 'Afeitado tradicional',
        precio: '40.00',
        duracion_minutos: 30,
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicio2Id = srv2.id;

    // 5. Crear 2 Reservas de prueba
    // Reserva 1: Peluquero 1, CONFIRMADA, Fecha 2026-10-10 10:00 UTC-5
    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluquero1Id,
        servicio_id: servicio1Id,
        fecha_hora_inicio: new Date('2026-10-10T15:00:00Z'),
        fecha_hora_fin: new Date('2026-10-10T15:45:00Z'),
        precio_snapshot: '60.00',
        duracion_snapshot_minutos: 45,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reserva1Id = r1.id;

    // Insertar pago para Reserva 1
    await db
      .insertInto('pagos')
      .values({
        reserva_id: reserva1Id,
        monto_abono: '30.00',
        saldo_pendiente: '30.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
      })
      .execute();

    // Reserva 2: Peluquero 2, PENDIENTE_PAGO, Fecha 2026-10-12 14:00 UTC-5
    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluquero2Id,
        servicio_id: servicio2Id,
        fecha_hora_inicio: new Date('2026-10-12T19:00:00Z'),
        fecha_hora_fin: new Date('2026-10-12T19:30:00Z'),
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'PENDIENTE_PAGO',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reserva2Id = r2.id;

    // 5. Horarios laborales para peluqueros de prueba (Lunes a Sábado 08:00 a 20:00)
    const horarios: any[] = [];
    for (let d = 1; d <= 6; d++) {
      horarios.push({
        peluquero_id: peluquero1Id,
        dia_semana: d,
        hora_inicio: '08:00:00',
        hora_fin: '20:00:00',
      });
      horarios.push({
        peluquero_id: peluquero2Id,
        dia_semana: d,
        hora_inicio: '08:00:00',
        hora_fin: '20:00:00',
      });
    }
    await db.insertInto('horarios_laborales').values(horarios).execute();

    // 6. Generar tokens JWT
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
    if (db) {
      // Restaurar configuracion permitir_pago_en_local_reserva_manual a true
      await db
        .insertInto('configuracion')
        .values({ clave: 'permitir_pago_en_local_reserva_manual', valor: 'true' })
        .onConflict((oc) =>
          oc.column('clave').doUpdateSet({ valor: 'true' }),
        )
        .execute();

      await db
        .deleteFrom('horarios_laborales')
        .where('peluquero_id', 'in', [peluquero1Id, peluquero2Id])
        .execute();

      await db
        .deleteFrom('pagos')
        .where('reserva_id', 'in', (eb) =>
          eb
            .selectFrom('reservas')
            .select('id')
            .where('peluquero_id', 'in', [peluquero1Id, peluquero2Id]),
        )
        .execute();

      await db
        .deleteFrom('reservas')
        .where('peluquero_id', 'in', [peluquero1Id, peluquero2Id])
        .execute();

      if (servicio1Id || servicio2Id) {
        await db
          .deleteFrom('servicios')
          .where('id', 'in', [servicio1Id, servicio2Id])
          .execute();
      }

      const usersToDelete = [adminId, peluquero1Id, peluquero2Id, clienteId].filter(
        Boolean,
      );
      if (usersToDelete.length > 0) {
        await db
          .deleteFrom('usuarios')
          .where('id', 'in', usersToDelete)
          .execute();
      }

      await db
        .deleteFrom('usuarios')
        .where('email', 'like', `%${testSuffix}%`)
        .execute();
    }

    if (app) {
      await app.close();
    }
  });

  it('1. Debe rechazar con 401 si no hay token', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/admin/reservas')
      .expect(401);

    expect(res.body.error).toBeDefined();
  });

  it('2. Debe rechazar con 403 para usuarios con rol CLIENTE', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/admin/reservas')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenCliente}`)
      .expect(403);

    expect(res.body.error).toBeDefined();
  });

  it('3. Debe rechazar con 403 para usuarios con rol PELUQUERO', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/admin/reservas')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenPeluquero}`)
      .expect(403);

    expect(res.body.error).toBeDefined();
  });

  it('4. Debe permitir acceso a ADMINISTRADOR y listar las reservas', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/admin/reservas')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
      .expect(200);

    expect(res.body).toHaveProperty('reservas');
    expect(res.body).toHaveProperty('total');
    expect(res.body).toHaveProperty('resumen');
    expect(Array.isArray(res.body.reservas)).toBe(true);

    const ids = res.body.reservas.map((r: any) => r.id);
    expect(ids).toContain(reserva1Id);
    expect(ids).toContain(reserva2Id);
  });

  it('5. Debe filtrar por estado', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/admin/reservas?estado=CONFIRMADA')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
      .expect(200);

    const ids = res.body.reservas.map((r: any) => r.id);
    expect(ids).toContain(reserva1Id);
    expect(ids).not.toContain(reserva2Id);
  });

  it('6. Debe filtrar por peluqueroId', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/admin/reservas?peluqueroId=${peluquero2Id}`)
      .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
      .expect(200);

    const ids = res.body.reservas.map((r: any) => r.id);
    expect(ids).toContain(reserva2Id);
    expect(ids).not.toContain(reserva1Id);
  });

  it('7. Debe filtrar por búsqueda textual (nombre del servicio)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/admin/reservas?busqueda=${encodeURIComponent(`Corte Master ${testSuffix}`)}`)
      .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
      .expect(200);

    const ids = res.body.reservas.map((r: any) => r.id);
    expect(ids).toContain(reserva1Id);
    expect(ids).not.toContain(reserva2Id);
  });

  it('8. Debe filtrar por rango de fechas (desde y hasta)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/admin/reservas?desde=2026-10-10&hasta=2026-10-11')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
      .expect(200);

    const ids = res.body.reservas.map((r: any) => r.id);
    expect(ids).toContain(reserva1Id);
    expect(ids).not.toContain(reserva2Id);
  });

  describe('T-066: POST /api/admin/reservas (Creación Manual de Reservas)', () => {
    it('9. Debe rechazar con 401 si no hay token', async () => {
      await request(app.getHttpServer())
        .post('/api/admin/reservas')
        .send({
          clienteId,
          servicioId: servicio1Id,
          fechaHoraInicio: '2026-10-20T15:00:00.000Z',
        })
        .expect(401);
    });

    it('10. Debe rechazar con 403 si el rol no es ADMINISTRADOR', async () => {
      await request(app.getHttpServer())
        .post('/api/admin/reservas')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenCliente}`)
        .send({
          clienteId,
          servicioId: servicio1Id,
          fechaHoraInicio: '2026-10-20T15:00:00.000Z',
        })
        .expect(403);
    });

    it('11. Debe crear reserva manual y confirmarla directo con pago en local (config=true)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/reservas')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({
          clienteId,
          peluqueroId: peluquero1Id,
          servicioId: servicio1Id,
          fechaHoraInicio: '2026-10-20T15:00:00.000Z',
          pagoEnLocal: true,
          medioPago: 'EFECTIVO',
        })
        .expect(201);

      expect(res.body.estado).toBe('CONFIRMADA');
      expect(res.body.pago).toBeDefined();
      expect(res.body.pago.estado).toBe('APROBADO');
      expect(res.body.pago.medioPago).toBe('EFECTIVO');

      // Verificar en BD
      const row = await db
        .selectFrom('reservas')
        .select(['id', 'estado'])
        .where('id', '=', res.body.id)
        .executeTakeFirst();
      expect(row?.estado).toBe('CONFIRMADA');
    });

    it('12. Debe crear nuevo cliente cuando se provee nuevoCliente y confirmar la cita', async () => {
      const nuevoEmail = `cliente_manual_${testSuffix}@sodix.pe`;
      const res = await request(app.getHttpServer())
        .post('/api/admin/reservas')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({
          nuevoCliente: {
            nombre: 'Nuevo Cliente Manual',
            email: nuevoEmail,
            telefono: '+51988887777',
          },
          peluqueroId: peluquero2Id,
          servicioId: servicio2Id,
          fechaHoraInicio: '2026-10-20T16:00:00.000Z',
          pagoEnLocal: true,
        })
        .expect(201);

      expect(res.body.estado).toBe('CONFIRMADA');

      // Verificar que el usuario fue creado con rol CLIENTE
      const usuarioCreado = await db
        .selectFrom('usuarios')
        .selectAll()
        .where('email', '=', nuevoEmail)
        .executeTakeFirst();
      expect(usuarioCreado).toBeDefined();
      expect(usuarioCreado?.rol).toBe('CLIENTE');
      expect(usuarioCreado?.nombre).toBe('Nuevo Cliente Manual');
    });

    it('13. Debe rechazar con 400 si pagoEnLocal=true pero la configuración está desactivada (false)', async () => {
      // Desactivar parámetro
      await db
        .updateTable('configuracion')
        .set({ valor: 'false' })
        .where('clave', '=', 'permitir_pago_en_local_reserva_manual')
        .execute();

      const res = await request(app.getHttpServer())
        .post('/api/admin/reservas')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({
          clienteId,
          peluqueroId: peluquero1Id,
          servicioId: servicio1Id,
          fechaHoraInicio: '2026-10-21T15:00:00.000Z',
          pagoEnLocal: true,
        })
        .expect(400);

      expect(res.body.error).toBeDefined();

      // Restaurar parámetro a true
      await db
        .updateTable('configuracion')
        .set({ valor: 'true' })
        .where('clave', '=', 'permitir_pago_en_local_reserva_manual')
        .execute();
    });

    it('14. Debe crear reserva en PENDIENTE_PAGO si pagoEnLocal=false', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/admin/reservas')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({
          clienteId,
          peluqueroId: peluquero2Id,
          servicioId: servicio2Id,
          fechaHoraInicio: '2026-10-21T17:00:00.000Z',
          pagoEnLocal: false,
        })
        .expect(201);

      expect(res.body.estado).toBe('PENDIENTE_PAGO');

      const row = await db
        .selectFrom('reservas')
        .select(['id', 'estado'])
        .where('id', '=', res.body.id)
        .executeTakeFirst();
      expect(row?.estado).toBe('PENDIENTE_PAGO');
    });
  });

  describe('T-067: POST /api/admin/reservas/:id/reasignar (Reasignación de Peluquero)', () => {
    it('15. Debe rechazar con 401 si no hay token', async () => {
      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reserva1Id}/reasignar`)
        .send({ peluqueroId: peluquero2Id })
        .expect(401);
    });

    it('16. Debe rechazar con 403 si el rol no es ADMINISTRADOR', async () => {
      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reserva1Id}/reasignar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenCliente}`)
        .send({ peluqueroId: peluquero2Id })
        .expect(403);
    });

    it('17. Debe reasignar exitosamente una reserva a un peluquero libre', async () => {
      // Reasignar reserva2 (que está en peluquero2Id) a peluquero1Id (que no tiene nada en 2026-10-12 14:00)
      const res = await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reserva2Id}/reasignar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({ peluqueroId: peluquero1Id })
        .expect(201);

      expect(res.body.peluqueroId).toBe(peluquero1Id);

      const row = await db
        .selectFrom('reservas')
        .select(['id', 'peluquero_id'])
        .where('id', '=', reserva2Id)
        .executeTakeFirst();
      expect(row?.peluquero_id).toBe(peluquero1Id);
    });

    it('18. Debe rechazar con 409 si el nuevo peluquero ya tiene una cita en ese horario (colisión 23P01)', async () => {
      // Crear un segundo cliente de prueba para evitar solapamiento de cliente (RN-06)
      const cli2 = await db
        .insertInto('usuarios')
        .values({
          email: `cli2_conflict_${testSuffix}@sodix.pe`,
          password_hash: 'hashed_password',
          nombre: 'Cliente 2 Conflict',
          telefono: `+519${Math.floor(10000000 + Math.random() * 90000000)}`,
          rol: 'CLIENTE',
          activo: true,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      // Crear una reserva para peluquero2Id en 2026-10-28 15:00-15:45 con clienteId
      const resConflicto = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluquero2Id,
          servicio_id: servicio1Id,
          fecha_hora_inicio: new Date('2026-10-28T15:00:00Z'),
          fecha_hora_fin: new Date('2026-10-28T15:45:00Z'),
          precio_snapshot: '60.00',
          duracion_snapshot_minutos: 45,
          estado: 'CONFIRMADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      // Crear otra reserva en el mismo horario para peluquero1Id con cli2
      const resOrigen = await db
        .insertInto('reservas')
        .values({
          cliente_id: cli2.id,
          peluquero_id: peluquero1Id,
          servicio_id: servicio1Id,
          fecha_hora_inicio: new Date('2026-10-28T15:00:00Z'),
          fecha_hora_fin: new Date('2026-10-28T15:45:00Z'),
          precio_snapshot: '60.00',
          duracion_snapshot_minutos: 45,
          estado: 'CONFIRMADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      // Intentar reasignar resOrigen a peluquero2Id -> DEBE FALLAR con 409 PELUQUERO_NO_DISPONIBLE
      const res = await request(app.getHttpServer())
        .post(`/api/admin/reservas/${resOrigen.id}/reasignar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({ peluqueroId: peluquero2Id })
        .expect(409);

      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBe('PELUQUERO_NO_DISPONIBLE');
    });

    it('19. Debe rechazar con 404 si la reserva o el peluquero no existen', async () => {
      const nonExistentUuid = 'a0000000-0000-4000-8000-000000000000';

      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${nonExistentUuid}/reasignar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({ peluqueroId: peluquero1Id })
        .expect(404);

      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reserva1Id}/reasignar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({ peluqueroId: nonExistentUuid })
        .expect(404);
    });
  });

  describe('T-068: POST /api/admin/reservas/:id/cancelar y /reembolsar (Cancelación y Reembolso)', () => {
    let reservaParaCancelarId: string;
    let reservaParaReembolsarId: string;

    beforeAll(async () => {
      // 1. Reserva para cancelar sin reembolso (con pago aprobado)
      const rCan = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluquero1Id,
          servicio_id: servicio1Id,
          fecha_hora_inicio: new Date('2026-10-29T15:00:00Z'),
          fecha_hora_fin: new Date('2026-10-29T15:45:00Z'),
          precio_snapshot: '60.00',
          duracion_snapshot_minutos: 45,
          estado: 'CONFIRMADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      reservaParaCancelarId = rCan.id;

      await db
        .insertInto('pagos')
        .values({
          reserva_id: reservaParaCancelarId,
          monto_abono: '60.00',
          saldo_pendiente: '0.00',
          medio_pago: 'TARJETA',
          estado: 'APROBADO',
          culqi_charge_id: 'chr_test_mock_charge_1',
        })
        .execute();

      // 2. Reserva para reembolsar manualmente (con pago aprobado y cargo Culqi mock/local)
      const rRef = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluquero2Id,
          servicio_id: servicio2Id,
          fecha_hora_inicio: new Date('2026-10-29T17:00:00Z'),
          fecha_hora_fin: new Date('2026-10-29T17:30:00Z'),
          precio_snapshot: '40.00',
          duracion_snapshot_minutos: 30,
          estado: 'CANCELADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      reservaParaReembolsarId = rRef.id;

      await db
        .insertInto('pagos')
        .values({
          reserva_id: reservaParaReembolsarId,
          monto_abono: '40.00',
          saldo_pendiente: '0.00',
          medio_pago: 'EFECTIVO',
          estado: 'APROBADO',
        })
        .execute();
    });

    it('20. Cancelar: Debe rechazar con 401 si no hay token y 403 para roles no autorizados', async () => {
      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reservaParaCancelarId}/cancelar`)
        .expect(401);

      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reservaParaCancelarId}/cancelar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenCliente}`)
        .expect(403);
    });

    it('21. Cancelar: Debe cancelar exitosamente la reserva dejando el pago intacto (APROBADO)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reservaParaCancelarId}/cancelar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .expect(201);

      expect(res.body.estado).toBe('CANCELADA');

      // Verificar en BD que la reserva está CANCELADA pero el pago sigue APROBADO
      const resDb = await db
        .selectFrom('reservas')
        .select(['id', 'estado'])
        .where('id', '=', reservaParaCancelarId)
        .executeTakeFirst();
      expect(resDb?.estado).toBe('CANCELADA');

      const pagoDb = await db
        .selectFrom('pagos')
        .select(['id', 'estado'])
        .where('reserva_id', '=', reservaParaCancelarId)
        .executeTakeFirst();
      expect(pagoDb?.estado).toBe('APROBADO');
    });

    it('22. Reembolsar: Debe rechazar con 401 si no hay token y 403 para roles no autorizados', async () => {
      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reservaParaReembolsarId}/reembolsar`)
        .expect(401);

      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reservaParaReembolsarId}/reembolsar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenCliente}`)
        .expect(403);
    });

    it('23. Reembolsar: Debe procesar el reembolso manual y cambiar pago a REEMBOLSADO', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/admin/reservas/${reservaParaReembolsarId}/reembolsar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .send({ motivo: 'Devolución acordada con cliente' })
        .expect(201);

      expect(res.body.estado).toBe('CANCELADA');
      expect(res.body.reembolso).toBeDefined();
      expect(res.body.reembolso.aplicado).toBe(true);

      // Verificar en BD que el pago pasó a REEMBOLSADO
      const pagoDb = await db
        .selectFrom('pagos')
        .select(['id', 'estado', 'culqi_refund_id'])
        .where('reserva_id', '=', reservaParaReembolsarId)
        .executeTakeFirst();
      expect(pagoDb?.estado).toBe('REEMBOLSADO');
      expect(pagoDb?.culqi_refund_id).toBeDefined();
    });

    it('24. Reembolsar: Debe rechazar con 400 si el pago no está aprobado (ej. PENDIENTE)', async () => {
      // Crear reserva con pago pendiente
      const rPend = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluquero1Id,
          servicio_id: servicio1Id,
          fecha_hora_inicio: new Date('2026-10-30T15:00:00Z'),
          fecha_hora_fin: new Date('2026-10-30T15:45:00Z'),
          precio_snapshot: '60.00',
          duracion_snapshot_minutos: 45,
          estado: 'PENDIENTE_PAGO',
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      await request(app.getHttpServer())
        .post(`/api/admin/reservas/${rPend.id}/reembolsar`)
        .set('Cookie', `${AUTH_COOKIE_NAME}=${tokenAdmin}`)
        .expect(400);
    });
  });
});



