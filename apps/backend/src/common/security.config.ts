import type { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

export function getAllowedOrigins(configService?: ConfigService): (string | RegExp)[] {
  const allowed: (string | RegExp)[] = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ];

  if (configService) {
    const frontendUrl = configService.get<string>('FRONTEND_URL');
    if (frontendUrl) {
      const normalized = frontendUrl.replace(/\/+$/, '');
      if (!allowed.includes(normalized)) {
        allowed.push(normalized);
      }
    }

    const ngrokUrl = configService.get<string>('NGROK_URL');
    if (ngrokUrl) {
      const normalized = ngrokUrl.replace(/\/+$/, '');
      if (!allowed.includes(normalized)) {
        allowed.push(normalized);
      }
    }
  }

  // Permitir túneles de ngrok para testing móvil y webhooks
  allowed.push(/^https:\/\/.*\.ngrok-free\.app$/);
  allowed.push(/^https:\/\/.*\.ngrok\.app$/);

  return allowed;
}

export function isOriginAllowed(requestOrigin: string, allowedList: (string | RegExp)[]): boolean {
  return allowedList.some((allowed) => {
    if (typeof allowed === 'string') {
      return allowed === requestOrigin;
    }
    if (allowed instanceof RegExp) {
      return allowed.test(requestOrigin);
    }
    return false;
  });
}

export function getCorsConfig(configService?: ConfigService): CorsOptions {
  const allowedOrigins = getAllowedOrigins(configService);

  return {
    origin: (requestOrigin, callback) => {
      // Peticiones del mismo origen o de herramientas (curl, supertest, Postman) sin cabecera Origin
      if (!requestOrigin) {
        return callback(null, true);
      }

      if (isOriginAllowed(requestOrigin, allowedOrigins)) {
        return callback(null, true);
      }

      return callback(
        new Error(`CORS bloqueado: origen no autorizado '${requestOrigin}'`),
        false,
      );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'X-Requested-With',
      'x-culqi-signature',
      'x-barberia-slug',
    ],
    exposedHeaders: ['Set-Cookie'],
  };
}

export function getHelmetConfig(configService?: ConfigService) {
  const allowedOrigins = getAllowedOrigins(configService)
    .filter((o): o is string => typeof o === 'string');

  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'", // Requerido por bundlers y modales interactivos
          'https://checkout.culqi.com',
          'https://js.culqi.com',
          'https://accounts.google.com',
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://fonts.googleapis.com',
        ],
        fontSrc: [
          "'self'",
          'https://fonts.gstatic.com',
          'data:',
        ],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https:',
          'http:',
        ],
        connectSrc: [
          "'self'",
          'https://api.culqi.com',
          'https://checkout.culqi.com',
          'https://accounts.google.com',
          ...allowedOrigins,
        ],
        frameSrc: [
          "'self'",
          'https://checkout.culqi.com',
          'https://accounts.google.com',
        ],
        frameAncestors: ["'none'"], // Previene Clickjacking (§3.10)
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'", 'https://accounts.google.com'],
      },
    },
    crossOriginEmbedderPolicy: false, // Permite cargar recursos cruzados como iframe de Culqi
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    frameguard: {
      action: 'deny',
    },
    noSniff: true,
    referrerPolicy: {
      policy: 'strict-origin-when-cross-origin',
    },
  });
}

export function applySecurity(app: INestApplication, configService: ConfigService) {
  app.use(getHelmetConfig(configService));
  app.enableCors(getCorsConfig(configService));
}
