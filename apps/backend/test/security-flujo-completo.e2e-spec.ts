import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from '../src/app.module';
import { applySecurity } from '../src/common/security.config';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { TokenService } from '../src/auth/token.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';
import { PAYMENT_GATEWAY, type IPaymentGateway } from '../src/payments/payment-gateway.interface';
import type { Database } from '../src/database/schema';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Fase 14: Hardening de Seguridad & Flujo Completo E2E (T-082 a T-087)', () => {
  let app: INestApplication;
  let db: Kysely<Database>;
  let tokenService: TokenService;

  let clienteAId: string;
  let clienteBId: string;
  let tokenClienteA: string;
  let tokenClienteB: string;

  let servicioId: string;
  let peluqueroId: string;
  let usuarioPeluqueroId: string;

  let createdReservaId: string;

  // Mock seguro para pasarela de pagos
  const mockPaymentGateway: IPaymentGateway = {
    crearCargo: async (params) => ({
      id: `chr_sec_${Date.now()}`,
      montoCentavos: params.montoCentavos,
      moneda: 'PEN',
      estado: 'APROBADO',
      proveedor: 'CULQI',
    }),
    crearReembolso: async () => ({
      id: 'ref_sec_123',
      estado: 'REEMBOLSADO',
      montoCentavos: 4000,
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
    const configService = app.get(ConfigService);

    // Aplicar las mismas capas de seguridad que en main.ts
    applySecurity(app, configService);
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.use(cookieParser());
    await app.init();

    tokenService = app.get(TokenService);

    // 1. Crear servicio
    const serv = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Seguridad E2E',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    servicioId = serv.id;

    // 2. Crear peluquero
    const pel = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Barbero Seguridad E2E',
        email: `barbero.sec.${Date.now()}@sodix.pe`,
        telefono: `987${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    peluqueroId = pel.id;

    // Horario laboral para que haya disponibilidad
    await db
      .insertInto('horarios_laborales')
      .values({
        peluquero_id: peluqueroId,
        dia_semana: 2, // Martes
        hora_inicio: '09:00',
        hora_fin: '19:00',
      })
      .execute();

    // 3. Crear Cliente A (Dueño legítimo)
    const clA = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Legítimo A',
        email: `cliente.a.${Date.now()}@sodix.pe`,
        telefono: `911${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteAId = clA.id;
    tokenClienteA = await tokenService.signToken({
      sub: clienteAId,
      email: clA.email,
      rol: 'CLIENTE',
      nombre: clA.nombre,
    });

    // 4. Crear Cliente B (Atacante / IDOR)
    const clB = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Atacante B',
        email: `cliente.b.${Date.now()}@sodix.pe`,
        telefono: `922${Math.floor(100000 + Math.random() * 900000)}`,
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz123456',
        rol: 'CLIENTE',
        activo: true,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    clienteBId = clB.id;
    tokenClienteB = await tokenService.signToken({
      sub: clienteBId,
      email: clB.email,
      rol: 'CLIENTE',
      nombre: clB.nombre,
    });
  });

  afterAll(async () => {
    if (createdReservaId) {
      await db.deleteFrom('pagos').where('reserva_id', '=', createdReservaId).execute();
      await db.deleteFrom('reservas').where('id', '=', createdReservaId).execute();
    }
    if (peluqueroId) {
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (clienteAId) {
      await db.deleteFrom('usuarios').where('id', '=', clienteAId).execute();
    }
    if (clienteBId) {
      await db.deleteFrom('usuarios').where('id', '=', clienteBId).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }
    await app.close();
    await db.destroy();
  });

  describe('1. Verificación de Headers de Seguridad y CORS (T-082, T-083)', () => {
    it('debe responder con Content-Security-Policy y cabeceras Helmet en las respuestas HTTP', async () => {
      const res = await request(app.getHttpServer()).get('/api/servicios');

      expect(res.status).toBe(200);
      expect(res.headers).toHaveProperty('x-content-type-options', 'nosniff');
      expect(res.headers).toHaveProperty('x-dns-prefetch-control', 'off');
      expect(res.headers).toHaveProperty('strict-transport-security');

      const csp = res.headers['content-security-policy'];
      expect(csp).toBeDefined();
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain('https://checkout.culqi.com');
      expect(csp).toContain('https://accounts.google.com');
    });

    it('debe permitir peticiones desde orígenes autorizados del frontend y reflejar Access-Control-Allow-Origin', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/servicios')
        .set('Origin', 'http://localhost:5173');

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });

    it('debe bloquear peticiones preflight CORS desde orígenes maliciosos no autorizados', async () => {
      const res = await request(app.getHttpServer())
        .options('/api/reservas')
        .set('Origin', 'https://malicious-phishing-site.com')
        .set('Access-Control-Request-Method', 'POST');

      // Nest/Express con CORS restringe la respuesta o no incluye Access-Control-Allow-Origin
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('2. Flujo Completo de Negocio con Verificación de Seguridad (Regresión & Hardening)', () => {
    it('Paso 1: Consulta de disponibilidad pública con schema validado (.strict())', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/disponibilidad')
        .query({
          servicioId,
          peluqueroId,
          fecha: '2026-10-13', // Martes futuro
        });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('bloques');
      expect(Array.isArray(res.body.bloques)).toBe(true);
    });

    it('Paso 2: Rechazar consulta de disponibilidad si se inyectan campos extras no permitidos (.strict())', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/disponibilidad')
        .query({
          servicioId,
          fecha: '2026-10-13',
          campoInvalido: 'hacker_data',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Paso 3: Crear reserva legítima para Cliente A en estado PENDIENTE_PAGO', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/reservas')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteA}`])
        .send({
          servicioId,
          peluqueroId,
          fechaHoraInicio: '2026-10-13T10:00:00Z',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.estado).toBe('PENDIENTE_PAGO');
      createdReservaId = res.body.id;
    });

    it('Paso 4: Rechazar pago si se inyectan campos no permitidos en el body (Mass Assignment / .strict())', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/pagos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteA}`])
        .send({
          reservaId: createdReservaId,
          culqiToken: 'tkn_test_valid',
          medioPago: 'TARJETA',
          injectedAdminRole: true,
          estadoForzado: 'APROBADO',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Paso 5: Protección IDOR — Cliente B no puede pagar la reserva de Cliente A', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/pagos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteB}`])
        .send({
          reservaId: createdReservaId,
          culqiToken: 'tkn_test_valid',
          medioPago: 'TARJETA',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('NO_AUTORIZADO');
    });

    it('Paso 6: Cliente A realiza el pago legítimo → Reserva pasa a CONFIRMADA', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/pagos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteA}`])
        .send({
          reservaId: createdReservaId,
          culqiToken: 'tkn_test_valid',
          medioPago: 'TARJETA',
        });

      expect(res.status).toBe(200);
      expect(res.body.estado).toBe('APROBADO');
      expect(res.body.reservaId).toBe(createdReservaId);

      // Confirmar en DB que la reserva pasó a CONFIRMADA
      const reservaDb = await db
        .selectFrom('reservas')
        .selectAll()
        .where('id', '=', createdReservaId)
        .executeTakeFirstOrThrow();
      expect(reservaDb.estado).toBe('CONFIRMADA');
    });

    it('Paso 7: Idempotencia en POST /api/pagos — Enviar de nuevo el pago retorna APROBADO sin duplicar', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/pagos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteA}`])
        .send({
          reservaId: createdReservaId,
          culqiToken: 'tkn_test_valid',
          medioPago: 'TARJETA',
        });

      expect(res.status).toBe(200);
      expect(res.body.estado).toBe('APROBADO');

      // Verificar que solo existe exactamente 1 registro de pago en la BD
      const pagosDb = await db
        .selectFrom('pagos')
        .selectAll()
        .where('reserva_id', '=', createdReservaId)
        .execute();
      expect(pagosDb.length).toBe(1);
    });

    it('Paso 8: Cliente A puede consultar el detalle de su reserva CONFIRMADA', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/reservas/${createdReservaId}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteA}`]);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(createdReservaId);
      expect(res.body.estado).toBe('CONFIRMADA');
    });

    it('Paso 9: Protección IDOR — Cliente B no puede consultar ni cancelar la reserva de Cliente A', async () => {
      // Intento de GET detalle por otro usuario
      const getRes = await request(app.getHttpServer())
        .get(`/api/reservas/${createdReservaId}`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteB}`]);
      expect(getRes.status).toBe(403);
      expect(getRes.body.error.code).toBe('NO_AUTORIZADO');

      // Intento de cancelación por otro usuario
      const cancelRes = await request(app.getHttpServer())
        .post(`/api/reservas/${createdReservaId}/cancelar`)
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenClienteB}`]);
      expect(cancelRes.status).toBe(403);
      expect(cancelRes.body.error.code).toBe('NO_AUTORIZADO');
    });
  });
});
