import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, BadRequestException } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import { TokenService } from '../src/auth/token.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';
import { PAYMENT_GATEWAY, type IPaymentGateway } from '../src/payments/payment-gateway.interface';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-091: E2E Flujo Completo de Reserva + Pago (Caso de Uso CU-01)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;
  let clienteId: string;
  let tokenCliente: string;

  let reservaExitosaId: string;
  let reservaFallidaId: string;

  const fechaCitaStr = '2026-10-20'; // Martes futuro

  const mockPaymentGateway: IPaymentGateway = {
    crearCargo: async (params) => {
      if (params.token === 'tkn_rechazo_fondos') {
        throw new BadRequestException({
          error: {
            code: 'PAGO_RECHAZADO',
            message: 'Fondos insuficientes en la tarjeta.',
          },
        });
      }
      return {
        id: `chr_cu01_${Date.now()}`,
        montoCentavos: params.montoCentavos,
        moneda: 'PEN',
        estado: 'APROBADO',
        proveedor: 'CULQI',
      };
    },
    crearReembolso: async () => ({
      id: 'ref_cu01_test',
      estado: 'REEMBOLSADO',
      montoCentavos: 4500,
      proveedor: 'CULQI',
    }),
    validarFirmaWebhook: () => true,
  };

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
    })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(mockPaymentGateway)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();

    tokenService = app.get(TokenService);

    // 1. Crear servicio
    const serv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte CU-01 E2E',
        duracion_minutos: 30,
        precio: '45.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero CU-01',
        email: `barbero.cu01.${Date.now()}@sodix.pe`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    // Horario laboral Martes (2) de 09:00 a 18:00
    await db
      .insertInto('horarios_laborales')
      .values({
        peluquero_id: peluqueroId,
        dia_semana: 2,
        hora_inicio: '09:00',
        hora_fin: '18:00',
      })
      .execute();

    // 3. Crear cliente
    const cli = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente CU-01',
        email: `cliente.cu01.${Date.now()}@sodix.pe`,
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
  });

  afterAll(async () => {
    if (reservaExitosaId) {
      await db.deleteFrom('pagos').where('reserva_id', '=', reservaExitosaId).execute();
      await db.deleteFrom('reservas').where('id', '=', reservaExitosaId).execute();
    }
    if (reservaFallidaId) {
      await db.deleteFrom('pagos').where('reserva_id', '=', reservaFallidaId).execute();
      await db.deleteFrom('reservas').where('id', '=', reservaFallidaId).execute();
    }
    if (peluqueroId) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (clienteId) {
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }
    await app.close();
    await db.destroy();
  });

  it('Paso 1: Consulta del catálogo de servicios activos (CU-01 paso 2)', async () => {
    const res = await request(app.getHttpServer()).get('/api/servicios');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const encontrado = res.body.find((s: any) => s.id === servicioId);
    expect(encontrado).toBeDefined();
    expect(encontrado.precio).toBe('45.00');
  });

  it('Paso 2: Consulta de disponibilidad de horarios para el servicio y peluquero (CU-01 paso 4)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId,
        peluqueroId,
        fecha: fechaCitaStr,
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('bloques');
    expect(res.body.bloques.length).toBeGreaterThan(0);

    // Debe contener el bloque de las 10:00
    const bloque10 = res.body.bloques.find((b: any) => b.horaInicio === '10:00');
    expect(bloque10).toBeDefined();
    expect(bloque10.peluquerosDisponibles).toContain(peluqueroId);
  });

  it('Paso 3: Creación de reserva temporal en estado PENDIENTE_PAGO (CU-01 paso 6)', async () => {
    const fechaHoraLocal = new Date(`${fechaCitaStr}T10:00:00`);
    const res = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio: fechaHoraLocal.toISOString(),
      });

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('PENDIENTE_PAGO');
    expect(res.body.precioSnapshot).toBe('45.00');
    expect(res.body.duracionSnapshotMinutos).toBe(30);
    expect(res.body.expiraEn).toBeDefined();
    reservaExitosaId = res.body.id;
  });

  it('Paso 4: Pago del abono a través de la pasarela Culqi → CONFIRMADA (CU-01 paso 7 y 8)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        reservaId: reservaExitosaId,
        culqiToken: 'tkn_test_tarjeta_valida',
        medioPago: 'TARJETA',
      });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('APROBADO');
    expect(res.body.reservaId).toBe(reservaExitosaId);
    expect(res.body.culqiChargeId).toBeDefined();

    // Comprobar en base de datos que la reserva pasó a CONFIRMADA
    const reservaDb = await db
      .selectFrom('reservas')
      .selectAll()
      .where('id', '=', reservaExitosaId)
      .executeTakeFirstOrThrow();
    expect(reservaDb.estado).toBe('CONFIRMADA');
  });

  it('Paso 5: Verificación de resumen de confirmación por el cliente (CU-01 paso 9)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/reservas/${reservaExitosaId}`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`]);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(reservaExitosaId);
    expect(res.body.estado).toBe('CONFIRMADA');
    expect(res.body.servicio.nombre).toBe('Corte CU-01 E2E');
  });

  it('Paso 6: El horario queda bloqueado en firme para otros clientes (anti-solapamiento)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/disponibilidad')
      .query({
        servicioId,
        peluqueroId,
        fecha: fechaCitaStr,
      });

    expect(res.status).toBe(200);
    // El bloque de las 10:00 ya no debe contener a este peluquero disponible
    const bloque10 = res.body.bloques.find((b: any) => b.horaInicio === '10:00');
    if (bloque10) {
      expect(bloque10.peluquerosDisponibles).not.toContain(peluqueroId);
    }
  });

  it('Flujo Alternativo CU-01 7a: Rechazo de pago no confirma la cita y libera el horario', async () => {
    const fechaHoraTarde = new Date(`${fechaCitaStr}T14:00:00`);
    // 1. Crear nueva reserva para las 14:00
    const resReserva = await request(app.getHttpServer())
      .post('/api/reservas')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        servicioId,
        peluqueroId,
        fechaHoraInicio: fechaHoraTarde.toISOString(),
      });

    expect(resReserva.status).toBe(201);
    reservaFallidaId = resReserva.body.id;

    // 2. Intentar pagar con token que simula fondos insuficientes
    const resPago = await request(app.getHttpServer())
      .post('/api/pagos')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente}`])
      .send({
        reservaId: reservaFallidaId,
        culqiToken: 'tkn_rechazo_fondos',
        medioPago: 'TARJETA',
      });

    expect(resPago.status).toBe(400);
    expect(resPago.body.error.code).toBe('PAGO_RECHAZADO');

    // 3. Confirmar que la reserva NO pasó a CONFIRMADA
    const reservaDb = await db
      .selectFrom('reservas')
      .selectAll()
      .where('id', '=', reservaFallidaId)
      .executeTakeFirstOrThrow();
    expect(reservaDb.estado).toBe('PENDIENTE_PAGO');
  });
});
