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

describe('T-053: GET /api/panel/agenda E2E Integration Tests (PostgreSQL Real)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;

  let peluquero1Id: string;
  let tokenPeluquero1: string;

  let peluquero2Id: string;
  let tokenPeluquero2: string;

  let clienteId: string;
  let cliente2Id: string;
  let clienteTelefono: string;
  let tokenCliente: string;

  let adminId: string;
  let tokenAdmin: string;

  let reservaP1A_Id: string;
  let reservaP1B_Id: string;
  let reservaP2_Id: string;

  const fechaPruebaStr = '2026-10-15';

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

    // 1. Crear servicio
    const serv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Agenda T-053',
        duracion_minutos: 30,
        precio: '45.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear Peluquero 1 con perfil
    const pel1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Carlos Barbero Agenda 1',
        email: `peluquero1_t053_${Date.now()}_${Math.random()}@sodix.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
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
        especialidad: 'Especialista en Degradados',
        foto_url: 'https://example.com/foto1.jpg',
      })
      .execute();

    tokenPeluquero1 = await tokenService.signToken({
      sub: peluquero1Id,
      email: pel1.email,
      rol: 'PELUQUERO',
    });

    // 3. Crear Peluquero 2 con perfil
    const pel2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Marcos Barbero Agenda 2',
        email: `peluquero2_t053_${Date.now()}_${Math.random()}@sodix.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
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
        especialidad: 'Barber Master',
      })
      .execute();

    tokenPeluquero2 = await tokenService.signToken({
      sub: peluquero2Id,
      email: pel2.email,
      rol: 'PELUQUERO',
    });

    // 4. Crear Clientes
    clienteTelefono = '9' + Math.floor(10000000 + Math.random() * 89999999);
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Juan Agenda',
        email: `cliente_t053_${Date.now()}_${Math.random()}@sodix.com`,
        telefono: clienteTelefono,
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

    const cli2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Pedro Agenda 2',
        email: `cliente2_t053_${Date.now()}_${Math.random()}@sodix.com`,
        telefono: '9' + Math.floor(10000000 + Math.random() * 89999999),
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente2Id = cli2.id;

    // 5. Crear Administrador
    const adm = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Admin Sodix Agenda',
        email: `admin_t053_${Date.now()}_${Math.random()}@sodix.com`,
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

    // 6. Crear reservas en fechaPruebaStr (2026-10-15 en America/Lima)
    // Cita 1 de Peluquero 1 (10:00 - 10:30 Lima = 15:00 UTC)
    const inicioP1A = new Date(`${fechaPruebaStr}T10:00:00-05:00`);
    const finP1A = new Date(`${fechaPruebaStr}T10:30:00-05:00`);
    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluquero1Id,
        servicio_id: servicioId,
        fecha_hora_inicio: inicioP1A,
        fecha_hora_fin: finP1A,
        precio_snapshot: '45.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaP1A_Id = r1.id;

    await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaP1A_Id,
        monto_abono: '45.00',
        saldo_pendiente: '0.00',
        medio_pago: 'YAPE',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_p1a',
      })
      .execute();

    // Cita 2 de Peluquero 1 (11:00 - 11:30 Lima = 16:00 UTC)
    const inicioP1B = new Date(`${fechaPruebaStr}T11:00:00-05:00`);
    const finP1B = new Date(`${fechaPruebaStr}T11:30:00-05:00`);
    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluquero1Id,
        servicio_id: servicioId,
        fecha_hora_inicio: inicioP1B,
        fecha_hora_fin: finP1B,
        precio_snapshot: '45.00',
        duracion_snapshot_minutos: 30,
        estado: 'COMPLETADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaP1B_Id = r2.id;

    // Cita de Peluquero 2 (mismo día 10:00 - 10:30 Lima = 15:00 UTC con Cliente 2)
    const inicioP2 = new Date(`${fechaPruebaStr}T10:00:00-05:00`);
    const finP2 = new Date(`${fechaPruebaStr}T10:30:00-05:00`);
    const r3 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente2Id,
        peluquero_id: peluquero2Id,
        servicio_id: servicioId,
        fecha_hora_inicio: inicioP2,
        fecha_hora_fin: finP2,
        precio_snapshot: '45.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaP2_Id = r3.id;
  });

  afterAll(async () => {
    if (db) {
      const pelIds = [peluquero1Id, peluquero2Id].filter(Boolean);
      if (pelIds.length > 0) {
        const resvs = await db.selectFrom('reservas').select('id').where('peluquero_id', 'in', pelIds).execute();
        const resvIds = resvs.map((r) => r.id);
        if (resvIds.length > 0) {
          await db.deleteFrom('pagos').where('reserva_id', 'in', resvIds).execute();
          await db.deleteFrom('reservas').where('id', 'in', resvIds).execute();
        }
        await db.deleteFrom('excepciones_horario').where('peluquero_id', 'in', pelIds).execute();
        await db.deleteFrom('perfiles_peluquero').where('usuario_id', 'in', pelIds).execute();
      }
      if (servicioId) {
        await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      }
      const userIds = [peluquero1Id, peluquero2Id, clienteId, cliente2Id, adminId].filter(Boolean);
      if (userIds.length > 0) {
        await db.deleteFrom('usuarios').where('id', 'in', userIds).execute();
      }
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. Sin autenticación -> 401 Unauthorized', async () => {
    const res = await request(app.getHttpServer()).get('/api/panel/agenda');
    expect(res.status).toBe(401);
  });

  it('2. Acceso con rol CLIENTE -> 403 Forbidden', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/panel/agenda')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('3. Acceso con rol ADMINISTRADOR -> 403 Forbidden (el endpoint es exclusivo de PELUQUERO)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/panel/agenda')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenAdmin}`]);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('4. Protección IDOR: Peluquero 1 solo recibe sus 2 citas y NUNCA la cita del Peluquero 2', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/panel/agenda?fecha=${fechaPruebaStr}`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

    expect(res.status).toBe(200);
    expect(res.body.fecha).toBe(fechaPruebaStr);
    expect(res.body.peluquero.id).toBe(peluquero1Id);
    expect(res.body.peluquero.nombre).toBe('Carlos Barbero Agenda 1');
    expect(res.body.peluquero.especialidad).toBe('Especialista en Degradados');

    // Resumen
    expect(res.body.resumen.totalCitas).toBe(2);
    expect(res.body.resumen.confirmadas).toBe(1);
    expect(res.body.resumen.completadas).toBe(1);

    // Citas
    expect(res.body.citas.length).toBe(2);
    const ids = res.body.citas.map((c: any) => c.id);
    expect(ids).toContain(reservaP1A_Id);
    expect(ids).toContain(reservaP1B_Id);
    expect(ids).not.toContain(reservaP2_Id); // ¡NUNCA debe ver la cita de Peluquero 2!

    // Validar detalles de cita
    const cita1 = res.body.citas.find((c: any) => c.id === reservaP1A_Id);
    expect(cita1.horaInicio).toBe('10:00');
    expect(cita1.horaFin).toBe('10:30');
    expect(cita1.cliente.nombre).toBe('Cliente Juan Agenda');
    expect(cita1.cliente.telefono).toBe(clienteTelefono);
    expect(cita1.servicio.nombre).toBe('Corte Agenda T-053');
    expect(cita1.pago.medioPago).toBe('YAPE');
    expect(cita1.pago.montoAbono).toBe('45.00');
  });

  it('5. Peluquero 2 solo recibe su 1 cita y NUNCA las citas del Peluquero 1', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/panel/agenda?fecha=${fechaPruebaStr}`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero2}`]);

    expect(res.status).toBe(200);
    expect(res.body.peluquero.id).toBe(peluquero2Id);
    expect(res.body.resumen.totalCitas).toBe(1);
    expect(res.body.citas.length).toBe(1);
    expect(res.body.citas[0].id).toBe(reservaP2_Id);
    expect(res.body.citas[0].id).not.toBe(reservaP1A_Id);
  });

  it('6. Fecha inválida -> 400 Bad Request', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/panel/agenda?fecha=fecha-invalida')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FECHA_INVALIDA');
  });

  describe('T-054: GET /api/panel/agenda/:id and Action Endpoints', () => {
    let reservaConfirmadaP1: string;
    let reservaCanceladaP1: string;

    beforeAll(async () => {
      // Crear una cita CONFIRMADA adicional para pruebas de transición
      const rConf = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluquero1Id,
          servicio_id: servicioId,
          fecha_hora_inicio: new Date('2026-10-16T15:00:00-05:00'),
          fecha_hora_fin: new Date('2026-10-16T15:30:00-05:00'),
          precio_snapshot: '45.00',
          duracion_snapshot_minutos: 30,
          estado: 'CONFIRMADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      reservaConfirmadaP1 = rConf.id;

      // Crear una cita CANCELADA para probar rechazo de transiciones inválidas
      const rCanc = await db
        .insertInto('reservas')
        .values({
          cliente_id: cliente2Id,
          peluquero_id: peluquero1Id,
          servicio_id: servicioId,
          fecha_hora_inicio: new Date('2026-10-16T16:00:00-05:00'),
          fecha_hora_fin: new Date('2026-10-16T16:30:00-05:00'),
          precio_snapshot: '45.00',
          duracion_snapshot_minutos: 30,
          estado: 'CANCELADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      reservaCanceladaP1 = rCanc.id;
    });

    it('7. GET /api/panel/agenda/:id -> Retorna detalle de cita propia', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/panel/agenda/${reservaP1A_Id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(reservaP1A_Id);
      expect(res.body.cliente.nombre).toBe('Cliente Juan Agenda');
      expect(res.body.servicio.nombre).toBe('Corte Agenda T-053');
      expect(res.body.estado).toBe('CONFIRMADA');
    });

    it('8. GET /api/panel/agenda/:id con ID inexistente -> 404 Not Found', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/agenda/00000000-0000-0000-0000-000000000000')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('RESERVA_NOT_FOUND');
    });

    it('9. GET /api/panel/agenda/:id sobre cita de OTRO peluquero -> 403 Forbidden (IDOR)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/panel/agenda/${reservaP2_Id}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('10. POST /api/panel/agenda/:id/completar sobre cita CONFIRMADA -> Pasa a COMPLETADA', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/panel/agenda/${reservaP1A_Id}/completar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(201);
      expect(res.body.id).toBe(reservaP1A_Id);
      expect(res.body.estado).toBe('COMPLETADA');

      // Verificar en BD
      const row = await db
        .selectFrom('reservas')
        .select('estado')
        .where('id', '=', reservaP1A_Id)
        .executeTakeFirst();
      expect(row?.estado).toBe('COMPLETADA');
    });

    it('11. POST /api/panel/agenda/:id/completar sobre cita de OTRO peluquero -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/panel/agenda/${reservaP2_Id}/completar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('12. POST /api/panel/agenda/:id/completar sobre cita ya CANCELADA -> 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/panel/agenda/${reservaCanceladaP1}/completar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
      expect(res.body.error.message).toContain('CANCELADA');
    });

    it('13. POST /api/panel/agenda/:id/no-show sobre cita CONFIRMADA -> Pasa a NO_SHOW', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/panel/agenda/${reservaConfirmadaP1}/no-show`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(201);
      expect(res.body.id).toBe(reservaConfirmadaP1);
      expect(res.body.estado).toBe('NO_SHOW');

      // Verificar en BD
      const row = await db
        .selectFrom('reservas')
        .select('estado')
        .where('id', '=', reservaConfirmadaP1)
        .executeTakeFirst();
      expect(row?.estado).toBe('NO_SHOW');
    });

    it('14. POST /api/panel/agenda/:id/no-show sobre cita ya NO_SHOW -> 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/panel/agenda/${reservaConfirmadaP1}/no-show`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
      expect(res.body.error.message).toContain('NO_SHOW');
    });
  });

  describe('T-055: POST /api/panel/bloqueos', () => {
    it('15. Crear bloqueo CIERRE de día completo -> tipo CIERRE, horaInicio/Fin null', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          fecha: '2026-11-30',
          motivo: 'Día Libre / Capacitación',
        });

      expect(res.status).toBe(201);
      expect(res.body.peluqueroId).toBe(peluquero1Id);
      expect(res.body.fecha).toBe('2026-11-30');
      expect(res.body.tipo).toBe('CIERRE');
      expect(res.body.horaInicio).toBeNull();
      expect(res.body.horaFin).toBeNull();
      expect(res.body.motivo).toBe('Día Libre / Capacitación');

      // Validar en PostgreSQL
      const row = await db
        .selectFrom('excepciones_horario')
        .selectAll()
        .where('id', '=', res.body.id)
        .executeTakeFirst();
      expect(row).toBeDefined();
      expect(row?.peluquero_id).toBe(peluquero1Id);
      expect(row?.tipo).toBe('CIERRE');
    });

    it('16. Crear bloqueo HORARIO_ESPECIAL con franja horaria -> tipo HORARIO_ESPECIAL', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          fecha: '2026-12-01',
          horaInicio: '13:00',
          horaFin: '15:00',
          motivo: 'Almuerzo extendido',
        });

      expect(res.status).toBe(201);
      expect(res.body.peluqueroId).toBe(peluquero1Id);
      expect(res.body.tipo).toBe('HORARIO_ESPECIAL');
      expect(res.body.horaInicio).toBe('13:00:00');
      expect(res.body.horaFin).toBe('15:00:00');
    });

    it('17. Intento de enviar peluquero_id null o ajeno -> Se fuerza siempre al usuario autenticado', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          fecha: '2026-12-02',
          peluquero_id: null,
          peluqueroId: peluquero2Id,
          motivo: 'Intento forzar global o ajeno',
        });

      expect(res.status).toBe(201);
      expect(res.body.peluqueroId).toBe(peluquero1Id);

      const row = await db
        .selectFrom('excepciones_horario')
        .selectAll()
        .where('id', '=', res.body.id)
        .executeTakeFirst();
      expect(row?.peluquero_id).toBe(peluquero1Id);
      expect(row?.peluquero_id).not.toBeNull();
    });

    it('18. Rango de horas inválido (horaFin <= horaInicio) -> 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          fecha: '2026-12-03',
          horaInicio: '15:00',
          horaFin: '13:00',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('19. Acceso con rol CLIENTE -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
        .send({
          fecha: '2026-12-04',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('19.1. Crear bloqueo multi-día (rango de fechas) -> Registra múltiples registros CIERRE en lote', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          fecha: '2026-12-10',
          fechaFin: '2026-12-14',
          motivo: 'Vacaciones de fin de año',
        });

      expect(res.status).toBe(201);
      expect(res.body.peluqueroId).toBe(peluquero1Id);
      expect(res.body.fecha).toBe('2026-12-10');
      expect(res.body.fechaFin).toBe('2026-12-14');
      expect(res.body.diasBloqueados).toBe(5);
      expect(res.body.tipo).toBe('CIERRE');

      // Validar que se crearon los 5 registros en base de datos
      const rows = await db
        .selectFrom('excepciones_horario')
        .selectAll()
        .where('peluquero_id', '=', peluquero1Id)
        .where('tipo', '=', 'CIERRE')
        .where('fecha', '>=', '2026-12-10' as any)
        .where('fecha', '<=', '2026-12-14' as any)
        .execute();

      expect(rows.length).toBe(5);
    });

    it('19.2. Bloqueo multi-día con fechaFin menor que fecha -> 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          fecha: '2026-12-20',
          fechaFin: '2026-12-15',
          motivo: 'Rango invertido inválido',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('19.3. Bloqueo multi-día con horas especificadas -> 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/panel/bloqueos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          fecha: '2026-12-10',
          fechaFin: '2026-12-14',
          horaInicio: '10:00',
          horaFin: '12:00',
          motivo: 'No se permiten horas en rango de múltiples días',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('T-056: GET/PATCH /api/panel/perfil', () => {
    it('20. GET /api/panel/perfil -> Retorna datos del perfil propio del peluquero', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/perfil')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(peluquero1Id);
      expect(res.body.nombre).toBe('Carlos Barbero Agenda 1');
      expect(res.body.email).toContain('peluquero1_t053_');
      expect(res.body.especialidad).toBe('Especialista en Degradados');
    });

    it('21. PATCH /api/panel/perfil -> Actualiza especialidad, bio y fotoUrl', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/panel/perfil')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          especialidad: 'Fade Master & Beard Stylist',
          bio: 'Más de 10 años de experiencia en barbería clásica y moderna.',
          fotoUrl: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9',
        });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(peluquero1Id);
      expect(res.body.especialidad).toBe('Fade Master & Beard Stylist');
      expect(res.body.bio).toBe('Más de 10 años de experiencia en barbería clásica y moderna.');
      expect(res.body.fotoUrl).toBe('https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9');
      expect(res.body.mensaje).toContain('exitosamente');

      // Validar en base de datos
      const dbRow = await db
        .selectFrom('perfiles_peluquero')
        .selectAll()
        .where('usuario_id', '=', peluquero1Id)
        .executeTakeFirst();
      expect(dbRow?.especialidad).toBe('Fade Master & Beard Stylist');
      expect(dbRow?.bio).toBe('Más de 10 años de experiencia en barbería clásica y moderna.');
      expect(dbRow?.foto_url).toBe('https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9');
    });

    it('22. Anti-IDOR: Intento de enviar usuario_id ajeno en PATCH no altera al otro peluquero', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/panel/perfil')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          usuario_id: peluquero2Id,
          peluqueroId: peluquero2Id,
          especialidad: 'Intento hackear a peluquero 2',
          bio: 'Hacked bio',
        });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(peluquero1Id);

      // Verificar que Peluquero 2 mantiene sus datos intactos
      const p2Db = await db
        .selectFrom('perfiles_peluquero')
        .selectAll()
        .where('usuario_id', '=', peluquero2Id)
        .executeTakeFirst();
      expect(p2Db?.especialidad).toBe('Barber Master');
      expect(p2Db?.bio).not.toBe('Hacked bio');
    });

    it('23. GET /api/panel/perfil con rol CLIENTE -> 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/perfil')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('24. PATCH /api/panel/perfil con especialidad que excede 150 caracteres -> 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/panel/perfil')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`])
        .send({
          especialidad: 'A'.repeat(151),
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Mejora Multi-vista: GET /api/panel/agenda (Semana / Mes / Rango)', () => {
    it('25. GET /api/panel/agenda?vista=semana -> Retorna citas de la semana completa y métricas', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/agenda?vista=semana&fecha=2026-10-16')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(200);
      expect(res.body.vista).toBe('semana');
      expect(res.body.fechaInicio).toBe('2026-10-12'); // Lunes
      expect(res.body.fechaFin).toBe('2026-10-18');    // Domingo
      expect(res.body.citas.length).toBeGreaterThanOrEqual(2);
      expect(res.body.resumen.totalCitas).toBeGreaterThanOrEqual(2);
      expect(res.body.resumen.ingresosTotales).toBeDefined();
    });

    it('26. GET /api/panel/agenda?vista=mes -> Retorna citas de todo el mes', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/agenda?vista=mes&fecha=2026-10-16')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(200);
      expect(res.body.vista).toBe('mes');
      expect(res.body.fechaInicio).toBe('2026-10-01');
      expect(res.body.fechaFin).toBe('2026-10-31');
      expect(res.body.citas.length).toBeGreaterThanOrEqual(2);
    });

    it('27. GET /api/panel/agenda?fechaInicio=2026-10-01&fechaFin=2026-10-20 -> Rango personalizado', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/agenda?fechaInicio=2026-10-01&fechaFin=2026-10-20')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(200);
      expect(res.body.vista).toBe('rango');
      expect(res.body.fechaInicio).toBe('2026-10-01');
      expect(res.body.fechaFin).toBe('2026-10-20');
      expect(res.body.citas.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('T-077: GET /api/panel/notificaciones (Notificaciones In-App del Peluquero)', () => {
    it('28. Rechaza solicitud sin autenticación con 401', async () => {
      const res = await request(app.getHttpServer()).get('/api/panel/notificaciones');
      expect(res.status).toBe(401);
    });

    it('29. Rechaza rol no autorizado (CLIENTE) con 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/notificaciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);
      expect(res.status).toBe(403);
    });

    it('30. Retorna notificaciones con ventana de 48h y formato adecuado para peluquero', async () => {
      // Crear una reserva confirmada reciente (dentro de las 48h) para peluquero 1
      const inicio = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const fin = new Date(inicio.getTime() + 30 * 60 * 1000);

      const resCreada = await db
        .insertInto('reservas')
        .values({
          cliente_id: clienteId,
          peluquero_id: peluquero1Id,
          servicio_id: servicioId,
          fecha_hora_inicio: inicio,
          fecha_hora_fin: fin,
          precio_snapshot: '45.00',
          duracion_snapshot_minutos: 30,
          estado: 'CONFIRMADA',
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      const res = await request(app.getHttpServer())
        .get('/api/panel/notificaciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero1}`]);

      expect(res.status).toBe(200);
      expect(res.body.ventanaHoras).toBe(48);
      expect(res.body.total).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(res.body.notificaciones)).toBe(true);

      const notif = res.body.notificaciones.find((n: any) => n.reservaId === resCreada.id);
      expect(notif).toBeDefined();
      expect(notif.codigo).toBe(resCreada.id.slice(0, 8).toUpperCase());
      expect(notif.clienteNombre).toBeDefined();
      expect(notif.servicioNombre).toBe('Corte Agenda T-053');
      expect(notif.montoAbonado).toBe('45.00');
    });

    it('31. Protegido contra IDOR: peluquero 2 no ve notificaciones de peluquero 1', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/panel/notificaciones')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenPeluquero2}`]);

      expect(res.status).toBe(200);
      // Las notificaciones de peluquero 2 deben ser exclusivamente suyas
      for (const n of res.body.notificaciones) {
        expect(n.peluqueroId).not.toBe(peluquero1Id);
      }
    });
  });
});
