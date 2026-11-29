import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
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
import { PAYMENT_GATEWAY } from '../src/payments/payment-gateway.interface';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('T-052: POST /api/reservas/:id/reprogramar Integration Tests (PostgreSQL Real)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;

  let cliente1Id: string;
  let tokenCliente1: string;

  let cliente2Id: string;
  let tokenCliente2: string;

  let reservaValidaId: string;
  let pagoValidoId: string;

  let reservaFueraPlazoId: string;
  let pagoFueraPlazoId: string;

  let reservaOcupadaId: string;
  let nuevaReservaCreadaId: string | null = null;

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
      .useValue({
        crearCargo: vi.fn(),
        crearReembolso: vi.fn().mockResolvedValue({
          id: 'ref_test_mock_t052',
          estado: 'REEMBOLSADO',
          montoCentavos: 2000,
          proveedor: 'CULQI',
        }),
        validarFirmaWebhook: vi.fn().mockReturnValue(true),
      })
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
        nombre: 'Corte y Barba Deluxe T-052',
        descripcion: 'Servicio premium para pruebas de reprogramacion',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero con perfil y horario laboral
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Carlos Barbero T-052',
        email: `peluquero_t052_${Date.now()}@sodix.com`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    await db
      .insertInto('perfiles_peluquero')
      .values({
        usuario_id: peluqueroId,
        especialidad: 'Barbero Especialista',
      })
      .execute();

    for (let dia = 0; dia <= 6; dia++) {
      await db
        .insertInto('horarios_laborales')
        .values({
          peluquero_id: peluqueroId,
          dia_semana: dia,
          hora_inicio: '08:00',
          hora_fin: '20:00',
        })
        .execute();
    }

    // 3. Crear Cliente 1 y Cliente 2
    const cli1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Uno Reprogramacion T-052',
        email: `cliente1_t052_${Date.now()}@barberiasodix.com`,
        telefono: `988${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente1Id = cli1.id;

    tokenCliente1 = await tokenService.signToken({
      sub: cliente1Id,
      email: cli1.email,
      rol: 'CLIENTE',
    });

    const cli2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Dos Ajeno T-052',
        email: `cliente2_t052_${Date.now()}@barberiasodix.com`,
        telefono: `989${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$dummyhashformockingonly1234567890',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    cliente2Id = cli2.id;

    tokenCliente2 = await tokenService.signToken({
      sub: cliente2Id,
      email: cli2.email,
      rol: 'CLIENTE',
    });

    // 4. Crear Reserva 1 (a 48 horas a futuro a las 10:00 AM, DENTRO de plazo)
    const fechaInicioValida = new Date(Date.now() + 48 * 60 * 60 * 1000);
    fechaInicioValida.setHours(10, 0, 0, 0);
    const fechaFinValida = new Date(fechaInicioValida.getTime() + 30 * 60 * 1000);

    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaInicioValida,
        fecha_hora_fin: fechaFinValida,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaValidaId = r1.id;

    const p1 = await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaValidaId,
        monto_abono: '20.00',
        saldo_pendiente: '20.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_mock_t052',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pagoValidoId = p1.id;

    // 5. Crear Reserva 2 (a 30 minutos a futuro, FUERA de plazo)
    const fechaInicioCercana = new Date(Date.now() + 30 * 60 * 1000);
    const fechaFinCercana = new Date(fechaInicioCercana.getTime() + 30 * 60 * 1000);

    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaInicioCercana,
        fecha_hora_fin: fechaFinCercana,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaFueraPlazoId = r2.id;

    const p2 = await db
      .insertInto('pagos')
      .values({
        reserva_id: reservaFueraPlazoId,
        monto_abono: '20.00',
        saldo_pendiente: '20.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_mock_fuera_plazo_t052',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    pagoFueraPlazoId = p2.id;

    // 6. Crear una Reserva Ocupada en un horario destino de prueba (a 72 horas a futuro a las 11:00 AM)
    const fechaOcupadaInicio = new Date(Date.now() + 72 * 60 * 60 * 1000);
    fechaOcupadaInicio.setHours(11, 0, 0, 0);
    const fechaOcupadaFin = new Date(fechaOcupadaInicio.getTime() + 30 * 60 * 1000);

    const rOcupada = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente2Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: fechaOcupadaInicio,
        fecha_hora_fin: fechaOcupadaFin,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaOcupadaId = rOcupada.id;
  });

  afterAll(async () => {
    if (db) {
      if (nuevaReservaCreadaId) {
        await db.deleteFrom('pagos').where('reserva_id', '=', nuevaReservaCreadaId).execute();
        await db.deleteFrom('reservas').where('id', '=', nuevaReservaCreadaId).execute();
      }
      await db
        .deleteFrom('pagos')
        .where('id', 'in', [pagoValidoId, pagoFueraPlazoId])
        .execute();
      await db
        .deleteFrom('reservas')
        .where('id', 'in', [reservaValidaId, reservaFueraPlazoId, reservaOcupadaId])
        .execute();
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('perfiles_peluquero').where('usuario_id', '=', peluqueroId).execute();
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroId, cliente1Id, cliente2Id]).execute();
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. IDOR: Cliente 2 intenta reprogramar la reserva de Cliente 1 -> 403 Forbidden (NO_AUTORIZADO)', async () => {
    const nuevaFecha = new Date(Date.now() + 72 * 60 * 60 * 1000);
    nuevaFecha.setHours(14, 0, 0, 0);

    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaValidaId}/reprogramar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente2}`])
      .send({
        fechaHoraInicio: nuevaFecha.toISOString(),
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NO_AUTORIZADO');
  });

  it('2. Fuera de plazo (< 2 horas): Rechaza con 400 FUERA_DE_PLAZO_CANCELACION y mantiene la cita CONFIRMADA', async () => {
    const nuevaFecha = new Date(Date.now() + 72 * 60 * 60 * 1000);
    nuevaFecha.setHours(14, 0, 0, 0);

    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaFueraPlazoId}/reprogramar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
      .send({
        fechaHoraInicio: nuevaFecha.toISOString(),
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('FUERA_DE_PLAZO_CANCELACION');
    expect(res.body.error.message).toContain('Para cambios de último momento');

    const reservaDb = await db
      .selectFrom('reservas')
      .select('estado')
      .where('id', '=', reservaFueraPlazoId)
      .executeTakeFirst();
    expect(reservaDb?.estado).toBe('CONFIRMADA');
  });

  it('3. Horario ocupado: Intenta reprogramar hacia un horario ya reservado por otro cliente -> 409 HORARIO_NO_DISPONIBLE', async () => {
    // La reserva rOcupada es a las 11:00 AM a 72 horas
    const fechaOcupada = new Date(Date.now() + 72 * 60 * 60 * 1000);
    fechaOcupada.setHours(11, 0, 0, 0);

    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaValidaId}/reprogramar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
      .send({
        fechaHoraInicio: fechaOcupada.toISOString(),
        peluqueroId,
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('HORARIO_NO_DISPONIBLE');
  });

  it('4. Reprogramación Exitosa: Modifica fecha/hora in-situ, mantiene CONFIRMADA y el pago APROBADO sin cobros/reembolsos', async () => {
    const nuevaFecha = new Date(Date.now() + 72 * 60 * 60 * 1000);
    nuevaFecha.setHours(15, 0, 0, 0);

    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaValidaId}/reprogramar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
      .send({
        fechaHoraInicio: nuevaFecha.toISOString(),
      });

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(reservaValidaId);
    expect(res.body.estado).toBe('CONFIRMADA');
    expect(res.body.mensaje).toBe('Cita reprogramada exitosamente.');
    expect(res.body.fechaHoraInicio).toBe(nuevaFecha.toISOString());

    // Verificar en BD que la reserva sigue CONFIRMADA y con nueva fecha
    const reservaDb = await db
      .selectFrom('reservas')
      .selectAll()
      .where('id', '=', reservaValidaId)
      .executeTakeFirst();
    expect(reservaDb?.estado).toBe('CONFIRMADA');
    expect(new Date(reservaDb!.fecha_hora_inicio).toISOString()).toBe(nuevaFecha.toISOString());

    // Verificar en BD que el pago sigue APROBADO intacto sin generar reembolso/anulación
    const pagoDb = await db
      .selectFrom('pagos')
      .selectAll()
      .where('reserva_id', '=', reservaValidaId)
      .executeTakeFirst();
    expect(pagoDb?.estado).toBe('APROBADO');
    expect(pagoDb?.monto_abono).toBe('20.00');
  });

  it('5. Límite de reprogramaciones: Intentar reprogramar por 2da vez retorna 400 LIMITE_REPROGRAMACIONES_ALCANZADO', async () => {
    // La reserva reservaValidaId ya fue reprogramada una vez en el test 4 (contador_reprogramaciones = 1)
    const nuevaFechaSegunda = new Date(Date.now() + 72 * 60 * 60 * 1000);
    nuevaFechaSegunda.setHours(16, 0, 0, 0);

    const res = await request(app.getHttpServer())
      .post(`/api/reservas/${reservaValidaId}/reprogramar`)
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
      .send({
        fechaHoraInicio: nuevaFechaSegunda.toISOString(),
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('LIMITE_REPROGRAMACIONES_ALCANZADO');
    expect(res.body.error.message).toContain('Has alcanzado el límite máximo');
  });
});
