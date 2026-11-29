import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { CULQI_CONFIG, type CulqiConfig } from '../culqi.provider';

@Injectable()
export class CulqiSignatureGuard implements CanActivate {
  constructor(
    @Inject(CULQI_CONFIG)
    private readonly config: CulqiConfig,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];
    const signatureHeader =
      request.headers['x-culqi-signature'] || request.headers['x-webhook-secret'];

    if (!authHeader && !signatureHeader) {
      throw new UnauthorizedException({
        error: {
          code: 'FIRMA_WEBHOOK_REQUERIDA',
          message: 'Cabecera de autenticación requerida para webhooks de Culqi.',
        },
      });
    }

    // 1. Validación de HTTP Basic Auth (Estándar de Culqi Webhooks)
    if (authHeader && authHeader.startsWith('Basic ')) {
      const base64Credentials = authHeader.slice(6).trim();
      let decoded = '';
      try {
        decoded = Buffer.from(base64Credentials, 'base64').toString('utf8');
      } catch {
        throw new UnauthorizedException({
          error: {
            code: 'FIRMA_WEBHOOK_INVALIDA',
            message: 'Formato Basic Auth inválido.',
          },
        });
      }

      const separatorIndex = decoded.indexOf(':');
      if (separatorIndex === -1) {
        throw new UnauthorizedException({
          error: {
            code: 'FIRMA_WEBHOOK_INVALIDA',
            message: 'Credenciales Basic Auth inválidas.',
          },
        });
      }

      const user = decoded.substring(0, separatorIndex);
      const pass = decoded.substring(separatorIndex + 1);

      const expectedUser = this.config.webhookUsername;
      const expectedPass = this.config.webhookPassword || this.config.webhookSecret;

      if (
        !expectedUser ||
        !expectedPass ||
        !this.safeTimingCompare(user, expectedUser) ||
        !this.safeTimingCompare(pass, expectedPass)
      ) {
        throw new UnauthorizedException({
          error: {
            code: 'FIRMA_WEBHOOK_INVALIDA',
            message: 'Credenciales Basic Auth de Culqi incorrectas.',
          },
        });
      }

      return true;
    }

    // 2. Validación de Bearer Token o Header de Firma Personalizada
    const tokenToValidate = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : signatureHeader;

    const expectedSecret = this.config.webhookSecret;

    if (
      !expectedSecret ||
      !tokenToValidate ||
      !this.safeTimingCompare(String(tokenToValidate), expectedSecret)
    ) {
      throw new UnauthorizedException({
        error: {
          code: 'FIRMA_WEBHOOK_INVALIDA',
          message: 'Firma o secreto de webhook Culqi inválido.',
        },
      });
    }

    return true;
  }

  /**
   * Comparación segura en tiempo constante para prevenir ataques de temporización (Timing Attacks).
   */
  private safeTimingCompare(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');

    if (bufA.length !== bufB.length) {
      return false;
    }

    return crypto.timingSafeEqual(bufA, bufB);
  }
}
