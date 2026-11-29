import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TokenService } from '../src/auth/token.service';
import { AUTH_COOKIE_NAME } from '../src/auth/constants';
import { PAYMENT_GATEWAY, type IPaymentGateway } from '../src/payments/payment-gateway.interface';

describe('T-047: Rate Limiting in POST /api/reservas and POST /api/pagos (e2e)', () => {
  let app: INestApplication;
  let tokenService: TokenService;
  let tokenCliente1: string;
  let tokenCliente2: string;

  const mockGateway: IPaymentGateway = {
    crearCargo: async () => ({
      id: 'chr_test_mock',
      montoCentavos: 3500,
      moneda: 'PEN',
      estado: 'APROBADO',
      proveedor: 'CULQI',
    }),
    crearReembolso: async () => ({
      id: 'ref_test_mock',
      estado: 'REEMBOLSADO',
      montoCentavos: 3500,
      proveedor: 'CULQI',
    }),
    validarFirmaWebhook: () => true,
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(mockGateway)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();

    tokenService = app.get(TokenService);

    tokenCliente1 = await tokenService.signToken({
      sub: 'cliente-rate-limit-1',
      email: 'cliente1.rl@sodix.com',
      rol: 'CLIENTE',
    });

    tokenCliente2 = await tokenService.signToken({
      sub: 'cliente-rate-limit-2',
      email: 'cliente2.rl@sodix.com',
      rol: 'CLIENTE',
    });
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('POST /api/pagos Rate Limit (limit: 5 por minuto)', () => {
    it('permite 5 peticiones y bloquea la 6ta petición con 429 TOO_MANY_REQUESTS', async () => {
      const payload = {
        reservaId: '123e4567-e89b-12d3-a456-426614174000',
        culqiToken: 'tkn_test_rl_123',
        medioPago: 'TARJETA',
      };

      // Peticiones 1 a 5: Dentro del límite
      for (let i = 1; i <= 5; i++) {
        const res = await request(app.getHttpServer())
          .post('/api/pagos')
          .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
          .send(payload);

        expect(res.status).not.toBe(429);
      }

      // Petición 6: Debe exceder el rate limit y devolver 429
      const res6 = await request(app.getHttpServer())
        .post('/api/pagos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
        .send(payload);

      expect(res6.status).toBe(429);
      expect(res6.body).toEqual({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Demasiadas peticiones. Por favor, intente de nuevo más tarde.',
        },
      });

      // Confirmar aislamiento: Cliente 2 no debe estar bloqueado
      const resCliente2 = await request(app.getHttpServer())
        .post('/api/pagos')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente2}`])
        .send(payload);

      expect(resCliente2.status).not.toBe(429);
    });
  });

  describe('POST /api/reservas Rate Limit (limit: 10 por minuto)', () => {
    it('permite 10 peticiones y bloquea la 11va petición con 429 TOO_MANY_REQUESTS', async () => {
      const payload = {
        servicioId: '123e4567-e89b-12d3-a456-426614174000',
        fechaHoraInicio: '2026-09-10T15:00:00.000Z',
      };

      // Peticiones 1 a 10: Dentro del límite
      for (let i = 1; i <= 10; i++) {
        const res = await request(app.getHttpServer())
          .post('/api/reservas')
          .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
          .send(payload);

        expect(res.status).not.toBe(429);
      }

      // Petición 11: Debe exceder el rate limit y devolver 429
      const res11 = await request(app.getHttpServer())
        .post('/api/reservas')
        .set('Cookie', [`${AUTH_COOKIE_NAME}=${tokenCliente1}`])
        .send(payload);

      expect(res11.status).toBe(429);
      expect(res11.body).toEqual({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Demasiadas peticiones. Por favor, intente de nuevo más tarde.',
        },
      });
    });
  });
});
