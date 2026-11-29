import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response, Request } from 'express';

/**
 * Sanitiza objetos o estructuras para que ningún log contenga contraseñas,
 * tokens o hashes (coding-standards.md §3.12).
 */
export function sanitizeSensitiveData(data: any): any {
  if (!data || typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeSensitiveData(item));
  }

  const sensitiveKeys = [
    'password',
    'password_hash',
    'passwordhash',
    'contrasena',
    'token',
    'culqitoken',
    'secret',
    'authorization',
    'cookie',
  ];

  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some((s) => lowerKey.includes(s))) {
      sanitized[key] = '[REDACTED]';
    } else if (value && typeof value === 'object') {
      sanitized[key] = sanitizeSensitiveData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorBody: {
      code: string;
      message: string;
      details?: any;
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'object' && res !== null && 'error' in res && typeof (res as any).error === 'object') {
        // Formato ya estandarizado { error: { code, message, details? } }
        const errObj = (res as any).error;
        errorBody = {
          code: errObj.code || 'HTTP_ERROR',
          message: errObj.message || exception.message,
          ...(errObj.details ? { details: errObj.details } : {}),
        };
      } else if (typeof res === 'object' && res !== null) {
        const nestRes = res as Record<string, any>;
        const code = nestRes.error
          ? String(nestRes.error).toUpperCase().replace(/\s+/g, '_')
          : `HTTP_${status}`;
        const message = Array.isArray(nestRes.message)
          ? nestRes.message.join(', ')
          : nestRes.message || exception.message;

        errorBody = {
          code,
          message,
        };
      } else {
        errorBody = {
          code: `HTTP_${status}`,
          message: String(res) || exception.message,
        };
      }
    } else {
      // Error no previsto (ej. error de DB, fallo de runtime)
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      const rawError = exception instanceof Error ? exception : new Error(String(exception));

      // Log seguro en el servidor sin exponer datos sensibles
      const sanitizedBody = sanitizeSensitiveData(request?.body);
      this.logger.error(
        `Error inesperado en [${request?.method}] ${request?.url} - Mensaje: ${rawError.message}`,
        rawError.stack,
      );
      if (sanitizedBody && Object.keys(sanitizedBody).length > 0) {
        this.logger.debug(`Contexto payload sanitizado: ${JSON.stringify(sanitizedBody)}`);
      }

      // Al cliente NUNCA se le devuelve el stack trace ni detalle interno de PostgreSQL/Kysely
      errorBody = {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Algo salió mal, intenta de nuevo.',
      };
    }

    response.status(status).json({ error: errorBody });
  }
}
