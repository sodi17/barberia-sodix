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

describe('T-049: GET /api/reservas/mias E2E Integration Tests (PostgreSQL Real)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let servicioId: string;
  let peluqueroId: string;

  let cliente1Id: string;
  let tokenCliente1: string;

  let cliente2Id: string;
  let tokenCliente2: string;

  let reserva1Id: string; // Próxima CONFIRMADA Cliente 1
  let reserva2Id: string; // Historial COMPLETADA Cliente 1
  let reserva3Id: string; // Próxima CANCELADA Cliente 1 (Historial)
  let reservaOtroClienteId: string; // Próxima CONFIRMADA Cliente 2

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
        nombre: 'Corte Degradado T-049',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero con perfil
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero Pro T-049',
        email: `barbero_t049_${Date.now()}@sodix.com`,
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
        especialidad: 'Especialista en Fade y Barba',
        bio: 'Barbero con 10 años de experiencia',
      })
      .execute();

    // 3. Crear Cliente 1
    const cli1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Uno T-049',
        email: `cliente1_t049_${Date.now()}@sodix.com`,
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

    // 4. Crear Cliente 2 (para probar IDOR)
    const cli2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Dos T-049',
        email: `cliente2_t049_${Date.now()}@sodix.com`,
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

    // 5. Crear Reserva 1 (Cliente 1: Próxima CONFIRMADA a futuro)
    const inicio1 = new Date(Date.now() + 48 * 60 * 60 * 1000); // en 2 días
    const fin1 = new Date(inicio1.getTime() + 30 * 60 * 1000);
    const r1 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio1,
        fecha_hora_fin: fin1,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reserva1Id = r1.id;

    await db
      .insertInto('pagos')
      .values({
        reserva_id: reserva1Id,
        monto_abono: '20.00',
        saldo_pendiente: '20.00',
        medio_pago: 'TARJETA',
        estado: 'APROBADO',
        culqi_charge_id: 'chr_test_r1_123',
      })
      .execute();

    // 6. Crear Reserva 2 (Cliente 1: Pasada COMPLETADA)
    const inicio2 = new Date(Date.now() - 72 * 60 * 60 * 1000); // hace 3 días
    const fin2 = new Date(inicio2.getTime() + 30 * 60 * 1000);
    const r2 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio2,
        fecha_hora_fin: fin2,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'COMPLETADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reserva2Id = r2.id;

    // 7. Crear Reserva 3 (Cliente 1: CANCELADA)
    const inicio3 = new Date(Date.now() + 96 * 60 * 60 * 1000);
    const fin3 = new Date(inicio3.getTime() + 30 * 60 * 1000);
    const r3 = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente1Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicio3,
        fecha_hora_fin: fin3,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CANCELADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reserva3Id = r3.id;

    // 8. Crear Reserva de Cliente 2 (para validar que Cliente 1 NO la vea)
    const inicioOtro = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const finOtro = new Date(inicioOtro.getTime() + 30 * 60 * 1000);
    const rOtro = await db
      .insertInto('reservas')
      .values({
        cliente_id: cliente2Id,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicioOtro,
        fecha_hora_fin: finOtro,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    reservaOtroClienteId = rOtro.id;
  });

  afterAll(async () => {
    if (db) {
      await db
        .deleteFrom('pagos')
        .where('reserva_id', 'in', [reserva1Id, reserva2Id, reserva3Id, reservaOtroClienteId])
        .execute();
      await db
        .deleteFrom('reservas')
        .where('id', 'in', [reserva1Id, reserva2Id, reserva3Id, reservaOtroClienteId])
        .execute();
      await db.deleteFrom('perfiles_peluquero').where('usuario_id', '=', peluqueroId).execute();
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
      await db.deleteFrom('usuarios').where('id', 'in', [peluqueroId, cliente1Id, cliente2Id]).execute();
      await db.destroy();
    }
    if (app) {
      await app.close();
    }
  });

  it('1. Requiere autenticación y rol CLIENTE (401 si no hay cookie)', async () => {
    const res = await request(app.getHttpServer()).get('/api/reservas/mias');
    expect(res.status).toBe(401);
  });

  it('2. Retorna solo las reservas del usuario autenticado (IDOR safe) y separadas en proximas e historial', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reservas/mias')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`]);

    expect(res.status).toBe(200);
    expect(res.body.proximas).toBeDefined();
    expect(res.body.historial).toBeDefined();

    // Validar aislamiento IDOR: Ninguna reserva debe pertenecer a Cliente 2
    const todosIds = [
      ...res.body.proximas.map((r: any) => r.id),
      ...res.body.historial.map((r: any) => r.id),
    ];
    expect(todosIds).toContain(reserva1Id);
    expect(todosIds).toContain(reserva2Id);
    expect(todosIds).toContain(reserva3Id);
    expect(todosIds).not.toContain(reservaOtroClienteId); // NO contiene la de Cliente 2

    // Validar clasificación:
    // Próxima: reserva1 (CONFIRMADA en 2 días)
    const proxima1 = res.body.proximas.find((r: any) => r.id === reserva1Id);
    expect(proxima1).toBeDefined();
    expect(proxima1.estado).toBe('CONFIRMADA');
    expect(proxima1.servicio.nombre).toBe('Corte Degradado T-049');
    expect(proxima1.peluquero.nombre).toBe('Barbero Pro T-049');
    expect(proxima1.peluquero.especialidad).toBe('Especialista en Fade y Barba');
    expect(proxima1.pago.montoAbono).toBe('20.00');
    expect(proxima1.pago.saldoPendiente).toBe('20.00');

    // Historial: reserva2 (COMPLETADA) y reserva3 (CANCELADA)
    const hist2 = res.body.historial.find((r: any) => r.id === reserva2Id);
    expect(hist2).toBeDefined();
    expect(hist2.estado).toBe('COMPLETADA');

    const hist3 = res.body.historial.find((r: any) => r.id === reserva3Id);
    expect(hist3).toBeDefined();
    expect(hist3.estado).toBe('CANCELADA');
  });

  it('3. Cliente 2 solo ve su propia reserva y no las de Cliente 1', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/reservas/mias')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente2}`]);

    expect(res.status).toBe(200);
    expect(res.body.proximas.length).toBe(1);
    expect(res.body.proximas[0].id).toBe(reservaOtroClienteId);
    expect(res.body.historial.length).toBe(0);
  });
});
