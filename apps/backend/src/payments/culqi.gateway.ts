import { Injectable, Inject, BadRequestException, InternalServerErrorException, Logger } from '@nestjs/common';
import type {
  IPaymentGateway,
  CargoParams,
  ResultadoCargo,
  ReembolsoParams,
  ResultadoReembolso,
} from './payment-gateway.interface';
import { CULQI_CONFIG, type CulqiConfig } from './culqi.provider';

@Injectable()
export class CulqiGatewayService implements IPaymentGateway {
  private readonly baseUrl = 'https://api.culqi.com/v2';
  private readonly logger = new Logger(CulqiGatewayService.name);

  constructor(
    @Inject(CULQI_CONFIG)
    private readonly config: CulqiConfig,
  ) {}

  /**
   * Procesa un cargo con la API de Culqi (POST /v2/charges).
   */
  async crearCargo(params: CargoParams): Promise<ResultadoCargo> {
    try {
      const response = await fetch(`${this.baseUrl}/charges`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.secretKeyOverride || this.config.secretKey}`,
        },
        body: JSON.stringify({
          amount: params.montoCentavos,
          currency_code: params.moneda || 'PEN',
          email: params.email,
          source_id: params.token,
          description: params.descripcion,
          metadata: params.metadata || {},
        }),
      });

      const data: any = await response.json();

      if (!response.ok) {
        const errorMsg =
          data?.user_message || data?.merchant_message || 'Error al procesar el pago con Culqi.';
        throw new BadRequestException({
          error: {
            code: 'PAGO_RECHAZADO',
            message: errorMsg,
            detail: data,
          },
        });
      }

      const estado: 'APROBADO' | 'RECHAZADO' | 'PENDIENTE' =
        data.outcome?.type === 'venta_exitosa' || data.capture === true
          ? 'APROBADO'
          : 'PENDIENTE';

      return {
        id: data.id,
        montoCentavos: data.amount,
        moneda: data.currency_code,
        estado,
        proveedor: 'CULQI',
        rawResponse: data,
      };
    } catch (err: any) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      throw new InternalServerErrorException({
        error: {
          code: 'CULQI_ERROR',
          message: err?.message || 'Error de comunicación con la pasarela de pagos Culqi.',
        },
      });
    }
  }

  /**
   * Determina si contable y operativamente la operación corresponde a una ANULACIÓN (mismo día / void)
   * o a una DEVOLUCIÓN (días posteriores / refund).
   */
  private resolverEstadoYTipo(
    culqiPayload?: any,
    fallbackErrorMsg?: string,
  ): { estado: 'ANULADO' | 'REEMBOLSADO'; tipo: 'ANULACION' | 'DEVOLUCION' } {
    const str = (
      culqiPayload?.state ||
      culqiPayload?.outcome?.type ||
      culqiPayload?.type ||
      fallbackErrorMsg ||
      ''
    ).toLowerCase();

    if (str.includes('anula') || str.includes('void')) {
      return { estado: 'ANULADO', tipo: 'ANULACION' };
    }

    // Evaluar fecha de creación del cargo en zona horaria de Lima (América/Lima)
    const creationDate = culqiPayload?.creation_date || culqiPayload?.created_at;
    if (creationDate) {
      const fechaCargo = new Date(
        typeof creationDate === 'number' && creationDate < 10000000000 ? creationDate * 1000 : creationDate,
      );
      if (!isNaN(fechaCargo.getTime())) {
        const hoyLima = new Date().toLocaleDateString('es-PE', { timeZone: 'America/Lima' });
        const cargoLima = fechaCargo.toLocaleDateString('es-PE', { timeZone: 'America/Lima' });
        if (hoyLima === cargoLima) {
          return { estado: 'ANULADO', tipo: 'ANULACION' };
        }
        return { estado: 'REEMBOLSADO', tipo: 'DEVOLUCION' };
      }
    }

    if (str.includes('devuel') || str.includes('refund')) {
      return { estado: 'REEMBOLSADO', tipo: 'DEVOLUCION' };
    }

    // Por defecto, cancelaciones en el ciclo en curso se tratan como ANULACIÓN
    return { estado: 'ANULADO', tipo: 'ANULACION' };
  }

  /**
   * Emite un reembolso o anulación a través de la API de Culqi (POST /v2/refunds).
   */
  async crearReembolso(params: ReembolsoParams): Promise<ResultadoReembolso> {
    try {
      const motivosCulqi = ['duplicado', 'fraudulento', 'solicitud_comprador'];
      const reason =
        params.motivo && motivosCulqi.includes(params.motivo)
          ? params.motivo
          : 'solicitud_comprador';

      const response = await fetch(`${this.baseUrl}/refunds`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.secretKeyOverride || this.config.secretKey}`,
        },
        body: JSON.stringify({
          charge_id: params.cargoId,
          amount: params.montoCentavos,
          reason,
        }),
      });

      const data: any = await response.json();

      if (!response.ok) {
        const errorMsg =
          data?.user_message || data?.merchant_message || 'No se pudo procesar el reembolso en Culqi.';
        const lowerMsg = typeof errorMsg === 'string' ? errorMsg.toLowerCase() : '';

        // 1. Idempotencia directa: Si Culqi indica explícitamente que ya fue procesado
        if (
          lowerMsg.includes('ya ha sido devuelto') ||
          lowerMsg.includes('already refunded') ||
          lowerMsg.includes('devuelto totalmente') ||
          lowerMsg.includes('ya fue devuelto') ||
          lowerMsg.includes('anulado') ||
          lowerMsg.includes('anulada') ||
          lowerMsg.includes('anulacion') ||
          lowerMsg.includes('anulación') ||
          lowerMsg.includes('ya fue reembolsado') ||
          lowerMsg.includes('reembolsado totalmente')
        ) {
          const fallbackId = data?.id || `refund_previo_${params.cargoId}`;
          const { estado, tipo } = this.resolverEstadoYTipo(data, errorMsg);
          this.logger.log(`Idempotencia Culqi: Cargo ${params.cargoId} ya procesado (${errorMsg}). Retornando ${tipo} (${estado}): ${fallbackId}`);
          return {
            id: fallbackId,
            estado,
            tipo,
            montoCentavos: params.montoCentavos,
            proveedor: 'CULQI',
          };
        }

        // 2. Verificación previa con GET /v2/charges/:id (para no enviar POST duplicado si Culqi ya procesó)
        this.logger.warn(
          `Culqi devolvió error en POST /refunds para ${params.cargoId} (${errorMsg}). Verificando estado en GET /charges...`,
        );

        try {
          const chargeResponse = await fetch(`${this.baseUrl}/charges/${params.cargoId}`, {
            headers: {
              Authorization: `Bearer ${params.secretKeyOverride || this.config.secretKey}`,
            },
          });
          const chargeData: any = await chargeResponse.json();

          if (
            chargeResponse.ok &&
            (Number(chargeData?.amount_refunded) > 0 ||
              chargeData?.current_amount === 0 ||
              chargeData?.state === 'anulada' ||
              chargeData?.state === 'devuelta')
          ) {
            const verificadoId = `refund_verificado_${params.cargoId}`;
            const { estado, tipo } = this.resolverEstadoYTipo(chargeData, errorMsg);
            this.logger.log(
              `Verificación Culqi exitosa: state=${chargeData.state}, amount_refunded=${chargeData.amount_refunded} para cargo ${params.cargoId}. Confirmando ${tipo} (${estado}).`,
            );
            return {
              id: verificadoId,
              estado,
              tipo,
              montoCentavos: params.montoCentavos,
              proveedor: 'CULQI',
            };
          }
        } catch (verifyErr: any) {
          this.logger.warn(`Error en verificación GET /charges a Culqi: ${verifyErr?.message}`);
        }

        // 3. Reintento único de POST /v2/refunds solo si el cargo aún no registra devolución
        try {
          const retryResponse = await fetch(`${this.baseUrl}/refunds`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${params.secretKeyOverride || this.config.secretKey}`,
            },
            body: JSON.stringify({
              charge_id: params.cargoId,
              amount: params.montoCentavos,
              reason: params.motivo || 'solicitud_comprador',
            }),
          });
          const retryData: any = await retryResponse.json();

          if (retryResponse.ok && retryData?.id) {
            const { estado, tipo } = this.resolverEstadoYTipo(retryData);
            this.logger.log(`Reembolso/Anulación Culqi exitoso tras reintento: id=${retryData.id}, cargoId=${params.cargoId}, tipo=${tipo}`);
            return {
              id: retryData.id,
              estado,
              tipo,
              montoCentavos: retryData.amount || params.montoCentavos,
              proveedor: 'CULQI',
            };
          }
        } catch (retryErr: any) {
          this.logger.warn(`Error en reintento a Culqi: ${retryErr?.message}`);
        }

        this.logger.error(`Culqi refund fallido para cargo ${params.cargoId}: ${errorMsg}`, JSON.stringify(data));
        throw new BadRequestException({
          error: {
            code: 'REEMBOLSO_FALLIDO',
            message: errorMsg,
            detail: data,
          },
        });
      }

      const { estado, tipo } = this.resolverEstadoYTipo(data);
      this.logger.log(`Reembolso/Anulación Culqi creado exitosamente: id=${data.id}, cargoId=${params.cargoId}, amount=${data.amount}, tipo=${tipo}`);
      return {
        id: data.id,
        estado,
        tipo,
        montoCentavos: data.amount,
        proveedor: 'CULQI',
      };
    } catch (err: any) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      throw new InternalServerErrorException({
        error: {
          code: 'CULQI_REEMBOLSO_ERROR',
          message: err?.message || 'Error al emitir reembolso con Culqi.',
        },
      });
    }
  }

  /**
   * Valida la firma del webhook de Culqi recibida en los headers.
   */
  validarFirmaWebhook(_payload: any, signature: string): boolean {
    if (!this.config.webhookSecret) {
      return false;
    }
    // Culqi webhook signature matching
    return signature === this.config.webhookSecret;
  }
}
