import {
  Injectable,
  Inject,
  Optional,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PagosRepository } from './pagos.repository';
import { ReservasRepository } from '../reservas/reservas.repository';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import { EmailService } from '../email/email.service';
import { BarberiasService } from '../barberias/barberias.service';
import { getCurrentBarberiaId } from '../common/tenant-context';
import { resolverPlantillaEmail } from '../email/templates/template-registry';
import { PAYMENT_GATEWAY, type IPaymentGateway } from './payment-gateway.interface';
import type { Selectable } from 'kysely';
import type { PagosTable, MedioPago } from '../database/schema';
import type { CrearPagoDto } from '@barberia-sodix/shared';

export interface RespuestaPagoExitoso {
  id: string;
  reservaId: string;
  estado: 'APROBADO';
  montoAbono: number;
  saldoPendiente: number;
  medioPago: MedioPago;
  culqiChargeId: string | null;
}

export interface ResultadoWebhook {
  received: boolean;
  event?: string;
  status: string;
  detail?: string;
}

@Injectable()
export class PagosService {
  private readonly logger = new Logger(PagosService.name);

  constructor(
    private readonly pagosRepo: PagosRepository,
    private readonly reservasRepo: ReservasRepository,
    private readonly configService: ConfiguracionService,
    @Inject(PAYMENT_GATEWAY)
    private readonly paymentGateway: IPaymentGateway,
    private readonly emailService: EmailService,
    @Optional()
    private readonly barberiasService?: BarberiasService,
  ) {}

  /**
   * Procesa el pago de una reserva con Culqi de forma idempotente y segura (T-045).
   */
  async procesarPago(
    clienteId: string,
    clienteEmail: string,
    dto: CrearPagoDto,
  ): Promise<RespuestaPagoExitoso> {
    // 1. Obtener y validar existencia de la reserva
    const reserva = await this.reservasRepo.buscarPorId(dto.reservaId);
    if (!reserva) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva especificada no existe.',
        },
      });
    }

    // 2. Validación IDOR: La reserva debe pertenecer al usuario autenticado (coding-standards.md §3.2)
    if (reserva.cliente_id !== clienteId) {
      throw new ForbiddenException({
        error: {
          code: 'NO_AUTORIZADO',
          message: 'No tienes permiso para pagar esta reserva.',
        },
      });
    }

    // 3. IDEMPOTENCIA: Verificar si ya existe un pago previo (coding-standards.md §3.8)
    const pagoExistente = await this.pagosRepo.buscarPorReservaId(dto.reservaId);
    if (pagoExistente && pagoExistente.estado === 'APROBADO') {
      this.logger.log(`Idempotencia activada para reserva ${dto.reservaId}: pago ya aprobado.`);
      return {
        id: pagoExistente.id,
        reservaId: dto.reservaId,
        estado: 'APROBADO',
        montoAbono: Number(pagoExistente.monto_abono),
        saldoPendiente: Number(pagoExistente.saldo_pendiente),
        medioPago: pagoExistente.medio_pago,
        culqiChargeId: pagoExistente.culqi_charge_id,
      };
    }

    // 4. Calcular el monto de abono seguro en el backend (no confiamos en valores del cliente)
    const configAdmin = await this.configService.obtenerConfiguracionAdmin();
    const { montoAbono, saldoPendiente } = this.configService.calcularMontoAbono(
      reserva.precio_snapshot,
      {
        tipoAbono: configAdmin.tipoAbono,
        porcentajeAbono: configAdmin.porcentajeAbono,
        montoFijoAbono: configAdmin.montoFijoAbono,
      },
    );

    // 5. Determinar medio de pago efectivo de forma segura (autodetección de Yape vs Tarjeta por prefijo del token)
    const medioPagoEfectivo: MedioPago = dto.culqiToken.startsWith('ype_')
      ? 'YAPE'
      : (dto.medioPago ?? 'TARJETA');

    // 6. Crear o reiniciar el registro de pago en estado PENDIENTE
    let pago: Selectable<PagosTable>;
    if (!pagoExistente) {
      pago = await this.pagosRepo.crear(
        dto.reservaId,
        montoAbono,
        saldoPendiente,
        medioPagoEfectivo,
      );
    } else if (pagoExistente.estado === 'RECHAZADO') {
      pago = await this.pagosRepo.reiniciarIntento(
        pagoExistente.id,
        medioPagoEfectivo,
        montoAbono,
        saldoPendiente,
      );
    } else {
      pago = pagoExistente;
    }

    // 7. Invocar a la pasarela de pagos (Culqi)
    try {
      const montoCentavos = Math.round(montoAbono * 100);
      const barberiaId = getCurrentBarberiaId();
      const credsCulqi = this.barberiasService
        ? await this.barberiasService.obtenerCredencialesCulqi(barberiaId).catch(() => null)
        : null;
      const barberiaActual = this.barberiasService
        ? await this.barberiasService.obtenerAdmin(barberiaId).catch(() => null)
        : null;
      const cargo = await this.paymentGateway.crearCargo({
        token: dto.culqiToken,
        montoCentavos,
        moneda: 'PEN',
        email: clienteEmail,
        descripcion: `Abono Reserva ${barberiaActual?.nombre || 'Barbería Sodix'}`,
        metadata: {
          reserva_id: dto.reservaId,
          pago_id: pago.id,
          ...(barberiaId ? { barberia_id: barberiaId } : {}),
        },
        ...(credsCulqi?.secretKey ? { secretKeyOverride: credsCulqi.secretKey } : {}),
      });

      if (cargo.estado === 'APROBADO') {
        await this.pagosRepo.marcarAprobadoConReserva(pago.id, dto.reservaId, cargo.id);

        // Envío asíncrono y tolerante a fallos del email de confirmación (T-075)
        this.enviarEmailConfirmacionSeguro(dto.reservaId, clienteEmail).catch((err) => {
          this.logger.error(`Error en background al enviar email de confirmación: ${err.message}`);
        });

        return {
          id: pago.id,
          reservaId: dto.reservaId,
          estado: 'APROBADO',
          montoAbono,
          saldoPendiente,
          medioPago: medioPagoEfectivo,
          culqiChargeId: cargo.id,
        };
      } else {
        await this.pagosRepo.marcarRechazado(pago.id);
        throw new BadRequestException({
          error: {
            code: 'PAGO_RECHAZADO',
            message: 'El pago no pudo procesarse. Puedes intentar con otro medio de pago.',
          },
        });
      }
    } catch (error: any) {
      await this.pagosRepo.marcarRechazado(pago.id);
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new BadRequestException({
        error: {
          code: 'PAGO_RECHAZADO',
          message: 'El pago no pudo procesarse. Puedes intentar con otro medio de pago.',
        },
      });
    }
  }

  /**
   * Procesa de forma segura e idempotente los eventos recibidos vía Webhook de Culqi (T-046).
   */
  async procesarWebhookCulqi(payload: any): Promise<ResultadoWebhook> {
    const eventType: string = payload?.type || '';

    // Deserialización segura del campo data (puede venir como JSON string o como objeto)
    let eventData = payload?.data;
    if (typeof eventData === 'string') {
      try {
        eventData = JSON.parse(eventData);
      } catch (err) {
        this.logger.warn(`No se pudo parsear el campo data como JSON en webhook ${eventType}`);
      }
    }

    if (eventType === 'charge.creation.succeeded') {
      const chargeId = eventData?.id;
      const reservaId =
        eventData?.metadata?.reserva_id ||
        eventData?.metadata?.reservaId ||
        eventData?.user_metadata?.reserva_id;

      // Localizar el pago por reserva_id o culqi_charge_id
      let pago: Selectable<PagosTable> | undefined;
      if (reservaId) {
        pago = await this.pagosRepo.buscarPorReservaId(reservaId);
      }
      if (!pago && chargeId) {
        pago = await this.pagosRepo.buscarPorCulqiChargeId(chargeId);
      }

      if (!pago) {
        this.logger.warn(
          `Webhook charge.creation.succeeded recibido pero no se encontró pago local para chargeId=${chargeId}, reservaId=${reservaId}`,
        );
        return { received: true, event: eventType, status: 'PAYMENT_NOT_FOUND' };
      }

      // IDEMPOTENCIA: Si ya está aprobado, no repetir actualización
      if (pago.estado === 'APROBADO') {
        this.logger.log(`Idempotencia webhook: pago ${pago.id} ya se encuentra APROBADO.`);
        return { received: true, event: eventType, status: 'IDEMPOTENT_IGNORED' };
      }

      // Transacción atómica: actualizar pago a APROBADO y reserva a CONFIRMADA
      await this.pagosRepo.marcarAprobadoConReserva(pago.id, pago.reserva_id, chargeId);
      this.logger.log(`Webhook: pago ${pago.id} y reserva ${pago.reserva_id} marcados como APROBADO/CONFIRMADA.`);

      // Envío asíncrono y tolerante a fallos del email de confirmación (T-075)
      this.enviarEmailConfirmacionSeguro(pago.reserva_id).catch((err) => {
        this.logger.error(`Error en webhook al enviar email de confirmación: ${err.message}`);
      });

      return { received: true, event: eventType, status: 'APROBADO' };
    }

    if (eventType === 'charge.creation.failed') {
      const chargeId = eventData?.id;
      const reservaId =
        eventData?.metadata?.reserva_id ||
        eventData?.metadata?.reservaId;

      let pago: Selectable<PagosTable> | undefined;
      if (reservaId) {
        pago = await this.pagosRepo.buscarPorReservaId(reservaId);
      }
      if (!pago && chargeId) {
        pago = await this.pagosRepo.buscarPorCulqiChargeId(chargeId);
      }

      if (pago && pago.estado !== 'APROBADO') {
        await this.pagosRepo.marcarRechazado(pago.id);
        this.logger.log(`Webhook: pago ${pago.id} marcado como RECHAZADO.`);
        return { received: true, event: eventType, status: 'RECHAZADO' };
      }

      return { received: true, event: eventType, status: 'IGNORED_OR_ALREADY_APPROVED' };
    }

    if (eventType === 'refund.creation.succeeded') {
      const refundId = eventData?.id;
      const chargeId =
        eventData?.charge_id ||
        eventData?.chargeId ||
        eventData?.data?.charge_id;

      let pago: Selectable<PagosTable> | undefined;
      if (chargeId) {
        pago = await this.pagosRepo.buscarPorCulqiChargeId(chargeId);
      }

      if (pago) {
        if (pago.estado === 'REEMBOLSADO') {
          return { received: true, event: eventType, status: 'IDEMPOTENT_IGNORED' };
        }
        await this.pagosRepo.marcarReembolsadoConReserva(pago.id, pago.reserva_id, refundId);
        this.logger.log(`Webhook: pago ${pago.id} y reserva ${pago.reserva_id} marcados como REEMBOLSADO/CANCELADA.`);
        return { received: true, event: eventType, status: 'REEMBOLSADO' };
      }

      return { received: true, event: eventType, status: 'CHARGE_NOT_FOUND' };
    }

    // Cualquier otro tipo de evento no manejado
    return { received: true, event: eventType, status: 'UNHANDLED_EVENT' };
  }

  /**
   * Crea un registro de pago asociado a una reserva.
   */
  async crear(
    reservaId: string,
    montoAbono: string | number,
    saldoPendiente: string | number,
    medioPago: MedioPago,
  ): Promise<Selectable<PagosTable>> {
    return await this.pagosRepo.crear(reservaId, montoAbono, saldoPendiente, medioPago);
  }

  /**
   * Marca el pago como aprobado con su id de cargo de Culqi.
   */
  async marcarAprobado(
    pagoId: string,
    culqiChargeId: string,
  ): Promise<Selectable<PagosTable> | undefined> {
    return await this.pagosRepo.marcarAprobado(pagoId, culqiChargeId);
  }

  /**
   * Marca el pago como rechazado.
   */
  async marcarRechazado(pagoId: string): Promise<Selectable<PagosTable> | undefined> {
    return await this.pagosRepo.marcarRechazado(pagoId);
  }

  /**
   * Marca el pago como reembolsado con su id de reembolso.
   */
  async marcarReembolsado(
    pagoId: string,
    culqiRefundId: string,
  ): Promise<Selectable<PagosTable> | undefined> {
    return await this.pagosRepo.marcarReembolsado(pagoId, culqiRefundId);
  }

  /**
   * Busca un pago por el ID de la reserva.
   */
  async buscarPorReservaId(reservaId: string): Promise<Selectable<PagosTable> | undefined> {
    return await this.pagosRepo.buscarPorReservaId(reservaId);
  }

  /**
   * Envía el email de confirmación de reserva (T-075) de forma segura y tolerante a fallos.
   * Si el envío de correo falla, no afecta el estado confirmado de la reserva ni del pago.
   */
  async enviarEmailConfirmacionSeguro(
    reservaId: string,
    clienteEmailFallback?: string,
  ): Promise<void> {
    try {
      const detalle = await this.reservasRepo.obtenerDetallePorId(reservaId);
      if (!detalle) {
        this.logger.warn(`No se pudo enviar email de confirmación: reserva ${reservaId} no encontrada`);
        return;
      }

      const emailDestinatario = detalle.clienteEmail || clienteEmailFallback;
      if (!emailDestinatario || emailDestinatario.endsWith('@invitado.sodix.local')) {
        this.logger.log(`Omitiendo envío de email de confirmación (reserva ${reservaId} sin correo de contacto)`);
        return;
      }

      const limiteCancelacionHoras = await this.reservasRepo.obtenerLimiteCancelacionHoras();
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const barberiaIdEmail = getCurrentBarberiaId();
      const emailConfig = this.barberiasService
        ? await this.barberiasService.obtenerConfigEmail(barberiaIdEmail).catch(() => null)
        : null;

      const plantilla = resolverPlantillaEmail(emailConfig?.plantillaEmail);
      const emailGenerado = plantilla.confirmacion({
        clienteNombre: detalle.clienteNombre || 'Estimado(a) Cliente',
        clienteEmail: emailDestinatario,
        reservaId: detalle.id,
        servicioNombre: detalle.servicioNombre,
        servicioDuracionMinutos: Number(detalle.servicioDuracionMinutos || detalle.duracionSnapshotMinutos),
        peluqueroNombre: detalle.peluqueroNombre,
        fechaHoraInicio: detalle.fechaHoraInicio,
        fechaHoraFin: detalle.fechaHoraFin,
        precioTotal: detalle.precioSnapshot,
        montoAbonado: detalle.pagoMontoAbono ?? 0,
        saldoPendiente: detalle.pagoSaldoPendiente ?? 0,
        medioPago: detalle.pagoMedioPago,
        limiteCancelacionHoras,
        frontendUrl,
        barberiaNombre: emailConfig?.fromName,
        barberiaSlug: emailConfig?.slug,
      });

      const resultado = await this.emailService.enviar(
        emailDestinatario,
        emailGenerado.asunto,
        emailGenerado.contenido,
        emailGenerado.contenidoHtml,
        emailConfig
          ? {
              fromName: emailConfig.fromName,
              replyTo: emailConfig.replyTo,
              smtpOverride: emailConfig.smtpOverride,
              brevoOverride: emailConfig.brevoOverride,
            }
          : undefined,
      );

      if (resultado.success) {
        this.logger.log(
          `Email de confirmación de reserva ${reservaId} enviado exitosamente a ${emailDestinatario} (MessageId: ${resultado.messageId})`,
        );
      } else {
        this.logger.warn(
          `No se pudo entregar email de confirmación para reserva ${reservaId}: ${resultado.error}`,
        );
      }
    } catch (err: any) {
      this.logger.error(
        `Error no controlado al enviar email de confirmación para reserva ${reservaId}: ${err.message}`,
        err.stack,
      );
    }
  }
}
