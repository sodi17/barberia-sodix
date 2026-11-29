import { vi, describe, it, expect, beforeEach } from 'vitest';
import { HttpException, HttpStatus } from '@nestjs/common';
import { GlobalExceptionFilter, sanitizeSensitiveData } from './global-exception.filter';

describe('GlobalExceptionFilter & sanitizeSensitiveData (T-085)', () => {
  describe('sanitizeSensitiveData', () => {
    it('debe redondear/ocultar contraseñas, tokens y hashes sensibles', () => {
      const input = {
        email: 'test@example.com',
        password: 'SuperSecretPassword123!',
        password_hash: '$2b$10$abcdefghijklmnopqrstuvwxyz',
        culqiToken: 'tkn_live_999999999',
        nested: {
          token: 'jwt.token.here',
          safeField: 'valor seguro',
        },
      };

      const sanitized = sanitizeSensitiveData(input);

      expect(sanitized.email).toBe('test@example.com');
      expect(sanitized.password).toBe('[REDACTED]');
      expect(sanitized.password_hash).toBe('[REDACTED]');
      expect(sanitized.culqiToken).toBe('[REDACTED]');
      expect(sanitized.nested.token).toBe('[REDACTED]');
      expect(sanitized.nested.safeField).toBe('valor seguro');
    });

    it('debe manejar arrays y tipos primitivos sin error', () => {
      expect(sanitizeSensitiveData(null)).toBeNull();
      expect(sanitizeSensitiveData(123)).toBe(123);
      expect(sanitizeSensitiveData('string')).toBe('string');
      expect(sanitizeSensitiveData([{ password: 'secret' }])).toEqual([{ password: '[REDACTED]' }]);
    });
  });

  describe('GlobalExceptionFilter', () => {
    let filter: GlobalExceptionFilter;
    let mockResponse: any;
    let mockRequest: any;
    let mockArgumentsHost: any;

    beforeEach(() => {
      filter = new GlobalExceptionFilter();
      mockResponse = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
      };
      mockRequest = {
        method: 'POST',
        url: '/api/test',
        body: { email: 'user@test.com', password: 'secretpassword' },
      };
      mockArgumentsHost = {
        switchToHttp: () => ({
          getResponse: () => mockResponse,
          getRequest: () => mockRequest,
        }),
      };
    });

    it('debe preservar formato de error existente si ya tiene { error: { code, message } }', () => {
      const exception = new HttpException(
        {
          error: {
            code: 'HORARIO_NO_DISPONIBLE',
            message: 'Ese horario ya no está disponible, elige otro.',
          },
        },
        HttpStatus.CONFLICT,
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: {
          code: 'HORARIO_NO_DISPONIBLE',
          message: 'Ese horario ya no está disponible, elige otro.',
        },
      });
    });

    it('debe mapear errores HTTP genéricos de NestJS al formato estándar', () => {
      const exception = new HttpException('Not Found', HttpStatus.NOT_FOUND);

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: {
          code: 'HTTP_404',
          message: 'Not Found',
        },
      });
    });

    it('debe ocultar errores internos de base de datos y no exponer stack traces al cliente (T-085)', () => {
      const dbError = new Error('error: syntax error at or near "SELECT" from pg_catalog');

      filter.catch(dbError, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Algo salió mal, intenta de nuevo.',
        },
      });
      // Asegurarse de que el mensaje crudo de PostgreSQL NO se envió al cliente
      const jsonArg = mockResponse.json.mock.calls[0][0];
      expect(JSON.stringify(jsonArg)).not.toContain('syntax error');
      expect(JSON.stringify(jsonArg)).not.toContain('pg_catalog');
    });
  });
});
