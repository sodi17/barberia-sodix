import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Auth Rate Limiting (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/auth/login Rate Limit (limit: 5 por minuto)', () => {
    it('should allow requests within limit (1-5) and block the 6th request with 429', async () => {
      const loginPayload = {
        email: 'nonexistent.user@test.com',
        password: 'Password123!',
      };

      // Peticiones 1 a 5: Dentro del umbral permitido
      for (let i = 1; i <= 5; i++) {
        const response = await request(app.getHttpServer())
          .post('/api/auth/login')
          .send(loginPayload);

        expect(response.status).not.toBe(429);
        expect([401, 400]).toContain(response.status);
      }

      // Petición 6: Exceso del límite
      const response6 = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send(loginPayload);

      expect(response6.status).toBe(429);
      expect(response6.body).toEqual({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Demasiadas peticiones. Por favor, intente de nuevo más tarde.',
        },
      });
    });
  });

  describe('POST /api/auth/registro Rate Limit (limit: 3 por hora)', () => {
    it('should allow requests within limit (1-3) and block the 4th request with 429', async () => {
      const registerPayload = {
        email: 'invalid-email-format',
        password: '123',
      };

      // Peticiones 1 a 3: Dentro del umbral
      for (let i = 1; i <= 3; i++) {
        const response = await request(app.getHttpServer())
          .post('/api/auth/registro')
          .send(registerPayload);

        expect(response.status).not.toBe(429);
        expect(response.status).toBe(400);
      }

      // Petición 4: Exceso del límite
      const response4 = await request(app.getHttpServer())
        .post('/api/auth/registro')
        .send(registerPayload);

      expect(response4.status).toBe(429);
      expect(response4.body).toEqual({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Demasiadas peticiones. Por favor, intente de nuevo más tarde.',
        },
      });
    });
  });

  describe('Isolation of Endpoints and Client IP', () => {
    it('should maintain independent counters per client IP and endpoint', async () => {
      const loginPayload = {
        email: 'test@barberia.com',
        password: 'Password123!',
      };

      // Exceder el límite de login desde IP Client A (127.0.0.1)
      for (let i = 0; i < 5; i++) {
        await request(app.getHttpServer())
          .post('/api/auth/login')
          .set('X-Forwarded-For', '192.168.1.100')
          .send(loginPayload);
      }

      const clientABlocked = await request(app.getHttpServer())
        .post('/api/auth/login')
        .set('X-Forwarded-For', '192.168.1.100')
        .send(loginPayload);

      expect(clientABlocked.status).toBe(429);

      // Petición desde IP Client B diferente (192.168.1.200) debe ser permitida
      const clientBResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .set('X-Forwarded-For', '192.168.1.200')
        .send(loginPayload);

      expect(clientBResponse.status).not.toBe(429);
    });
  });
});
