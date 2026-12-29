import {
  Injectable,
  Inject,
  forwardRef,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  Optional,
} from '@nestjs/common';
import type { Selectable, Insertable } from 'kysely';
import type { ReservasTable } from '../database/schema';
import { ReservasRepository } from './reservas.repository';
import { DisponibilidadService } from '../horarios/disponibilidad.service';
import { PagosRepository } from '../payments/pagos.repository';
import {
  PAYMENT_GATEWAY,
  type IPaymentGateway,
} from '../payments/payment-gateway.interface';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import { EmailService } from '../email/email.service';
import { resolverPlantillaEmail } from '../email/templates/template-registry';
import { BarberiasService } from '../barberias/barberias.service';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type {
  CrearReservaDto,
  ReprogramarReservaDto,
  DesgloseCancelacionDto,
} from '@barberia-sodix/shared';

export interface ReservaCreadaResponse {
  id: string;
  clienteId: string;
  peluqueroId: string;
  servicioId: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  precioSnapshot: string;
  duracionSnapshotMinutos: number;
  estado: string;
  reservaOrigenId?: string | null;
  expiraEn: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReservaItemDto {
  id: string;
  clienteId: string;
  peluqueroId: string;
  servicioId: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  estado: string;
  precioSnapshot: string;
  duracionSnapshotMinutos: number;
  reservaOrigenId?: string | null;
  reprogramadaAt?: string | null;
  contadorReprogramaciones?: number;
  createdAt: string;
  updatedAt: string;
  servicio: {
    id: string;
    nombre: string;
    descripcion?: string;
    duracionMinutos: number;
  };
  peluquero: {
    id: string;
    nombre: string;
    especialidad?: string;
    fotoUrl?: string;
  };
  pago?: {
    id: string;
    estado: string;
    montoAbono: string;
    saldoPendiente: string;
    medioPago: string;
    culqiChargeId?: string | null;
  } | null;
}

export interface MisReservasResponse {
  proximas: ReservaItemDto[];
  historial: ReservaItemDto[];
}

export interface CancelacionReservaResponse {
  id: string;
  estado: 'CANCELADA';
  mensaje: string;
  reembolso?: {
    aplicado: boolean;
    montoAbonoReembolsado: string;
    culqiRefundId?: string;
    tipo?: 'ANULACION' | 'DEVOLUCION' | 'RETENCION_TOTAL';
    mensaje?: string;
  } | null;
  desglose?: DesgloseCancelacionDto;
}

export interface ReprogramacionReservaResponse {
  id: string;
  estado: string;
  mensaje: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  peluqueroId: string;
  servicioId: string;
  reprogramadaAt?: string | null;
  contadorReprogramaciones?: number;
}

@Injectable()
export class ReservasService {
  private readonly logger = new Logger(ReservasService.name);

  constructor(
    private readonly reservasRepository: ReservasRepository,
    private readonly disponibilidadService: DisponibilidadService,
    private readonly configuracionService: ConfiguracionService,
    @Inject(forwardRef(() => PagosRepository))
    private readonly pagosRepository: PagosRepository,
    @Inject(forwardRef(() => PAYMENT_GATEWAY))
    private readonly paymentGateway: IPaymentGateway,
    private readonly emailService: EmailService,
    @Optional()
    private readonly barberiasService?: BarberiasService,
  ) {}

  /**
   * Crea una reserva en estado PENDIENTE_PAGO con snapshots de precio y duración.
   * Si no se especifica peluqueroId, asigna automáticamente al primer peluquero disponible (D-011).
   * Admite opcionalmente reservaOrigenId para trazabilidad de reprogramaciones (CU-07).
   */
  async crear(
    clienteId: string,
    dto: CrearReservaDto,
    reservaOrigenId?: string,
  ): Promise<ReservaCreadaResponse> {
    // 1. Obtener y validar servicio
    const servicio = await this.reservasRepository.obtenerServicioActivo(
      dto.servicioId,
    );
    if (!servicio) {
      throw new NotFoundException({
        error: {
          code: 'SERVICIO_NO_ENCONTRADO',
          message: 'El servicio solicitado no existe o no está activo.',
        },
      });
    }

    // 2. Validar timestamps y duración
    const inicio = new Date(dto.fechaHoraInicio);
    if (isNaN(inicio.getTime())) {
      throw new BadRequestException({
        error: {
          code: 'FECHA_INVALIDA',
          message: 'La fecha y hora de inicio no es válida.',
        },
      });
    }

    const duracionMinutos = servicio.duracion_minutos;
    const fin = new Date(inicio.getTime() + duracionMinutos * 60 * 1000);

    // 3. Resolver peluquero ("cualquiera disponible" vs peluquero específico)
    let peluqueroId: string;

    if (dto.peluqueroId) {
      const peluquero = await this.reservasRepository.obtenerPeluqueroActivo(
        dto.peluqueroId,
      );
      if (!peluquero) {
        throw new NotFoundException({
          error: {
            code: 'PELUQUERO_NO_ENCONTRADO',
            message: 'El peluquero solicitado no existe o no está activo.',
          },
        });
      }
      peluqueroId = dto.peluqueroId;
    } else {
      // Modo "cualquiera disponible" (D-011): consultar disponibilidad en la fecha solicitada
      const anio = inicio.getFullYear();
      const mes = String(inicio.getMonth() + 1).padStart(2, '0');
      const dia = String(inicio.getDate()).padStart(2, '0');
      const fechaStr = `${anio}-${mes}-${dia}`;

      const bloques =
        await this.disponibilidadService.obtenerDisponibilidad({
          fecha: fechaStr,
          servicioId: dto.servicioId,
        });

      const horaInicioStr = `${String(inicio.getHours()).padStart(2, '0')}:${String(
        inicio.getMinutes(),
      ).padStart(2, '0')}`;

      const bloque = bloques.find((b) => b.horaInicio === horaInicioStr);
      const primerPeluquero = bloque?.peluquerosDisponibles?.[0];

      if (!primerPeluquero) {
        throw new ConflictException({
          error: {
            code: 'HORARIO_NO_DISPONIBLE',
            message: 'Ese horario se acaba de ocupar. Elige otro para continuar.',
          },
        });
      }

      peluqueroId = primerPeluquero;
    }

    // 4. Preparar datos de la reserva con snapshots inmutables (RN-09)
    const datosReserva: Insertable<ReservasTable> = {
      cliente_id: clienteId,
      peluquero_id: peluqueroId,
      servicio_id: dto.servicioId,
      fecha_hora_inicio: inicio,
      fecha_hora_fin: fin,
      precio_snapshot: servicio.precio,
      duracion_snapshot_minutos: duracionMinutos,
      estado: 'PENDIENTE_PAGO',
      reserva_origen_id: reservaOrigenId ?? null,
    };

    // 5. Intentar inserción con reintento si choca con reserva PENDIENTE_PAGO vencida (CU-01 flujo 6b)
    const reserva = await this.insertarConReintentoPorVencimiento(datosReserva);

    // 6. Calcular timestamp exacto de expiración de la reserva temporal (T-036 / T-039)
    const ventanaMinutos =
      await this.reservasRepository.obtenerVentanaReservaTemporalMinutos();
    const createdAtDate = new Date(reserva.created_at as unknown as string | Date);
    const expiraEn = new Date(
      createdAtDate.getTime() + ventanaMinutos * 60 * 1000,
    ).toISOString();

    return {
      id: reserva.id,
      clienteId: reserva.cliente_id,
      peluqueroId: reserva.peluquero_id,
      servicioId: reserva.servicio_id,
      fechaHoraInicio: new Date(reserva.fecha_hora_inicio).toISOString(),
      fechaHoraFin: new Date(reserva.fecha_hora_fin).toISOString(),
      precioSnapshot: reserva.precio_snapshot,
      duracionSnapshotMinutos: reserva.duracion_snapshot_minutos,
      estado: reserva.estado,
      reservaOrigenId: reserva.reserva_origen_id ?? null,
      expiraEn,
      createdAt: createdAtDate.toISOString(),
      updatedAt: new Date(reserva.updated_at as unknown as string | Date).toISOString(),
    };
  }

  /**
   * Lista las reservas del cliente autenticado separadas en próximas e historial (T-049 / F-11).
   */
  async listarMias(clienteId: string): Promise<MisReservasResponse> {
    // Limpieza de reservas temporales vencidas (RN-12, CU-01 6b)
    await this.reservasRepository.cancelarReservasPendientesVencidas();

    const filas = await this.reservasRepository.listarPorClienteId(clienteId);
    const ahora = new Date();

    const transformada: ReservaItemDto[] = filas.map((f) => ({
      id: f.id,
      clienteId: f.clienteId,
      peluqueroId: f.peluqueroId,
      servicioId: f.servicioId,
      fechaHoraInicio: new Date(f.fechaHoraInicio).toISOString(),
      fechaHoraFin: new Date(f.fechaHoraFin).toISOString(),
      estado: f.estado,
      precioSnapshot: f.precioSnapshot,
      duracionSnapshotMinutos: f.duracionSnapshotMinutos,
      reprogramadaAt: f.reprogramadaAt ? new Date(f.reprogramadaAt).toISOString() : null,
      contadorReprogramaciones: Number(f.contadorReprogramaciones ?? 0),
      createdAt: new Date(f.createdAt).toISOString(),
      updatedAt: new Date(f.updatedAt).toISOString(),
      servicio: {
        id: f.servicioId,
        nombre: f.servicioNombre,
        duracionMinutos: f.servicioDuracionMinutos,
      },
      peluquero: {
        id: f.peluqueroId,
        nombre: f.peluqueroNombre,
        especialidad: f.peluqueroEspecialidad || 'Estilista Profesional',
        fotoUrl: f.peluqueroFotoUrl || undefined,
      },
      pago: f.pagoId
        ? {
            id: f.pagoId,
            estado: f.pagoEstado,
            montoAbono: f.pagoMontoAbono,
            saldoPendiente: f.pagoSaldoPendiente,
            medioPago: f.pagoMedioPago,
            culqiChargeId: f.pagoCulqiChargeId,
          }
        : null,
    }));

    const proximas: ReservaItemDto[] = [];
    const historial: ReservaItemDto[] = [];

    for (const item of transformada) {
      const fechaInicio = new Date(item.fechaHoraInicio);
      const esFutura = fechaInicio.getTime() >= ahora.getTime();
      const esActiva = item.estado === 'CONFIRMADA' || item.estado === 'PENDIENTE_PAGO';

      if (esFutura && esActiva) {
        proximas.push(item);
      } else {
        historial.push(item);
      }
    }

    proximas.sort(
      (a, b) =>
        new Date(a.fechaHoraInicio).getTime() -
        new Date(b.fechaHoraInicio).getTime(),
    );

    historial.sort(
      (a, b) =>
        new Date(b.fechaHoraInicio).getTime() -
        new Date(a.fechaHoraInicio).getTime(),
    );

    return { proximas, historial };
  }

  /**
   * Obtiene el detalle de una reserva específica para el cliente autenticado (T-050 / F-15, F-17).
   * Valida IDOR: si la reserva pertenece a otro cliente, responde 403 Forbidden (NO_AUTORIZADO).
   */
  async obtenerDetalle(id: string, clienteId: string): Promise<ReservaItemDto> {
    // Limpieza de reservas temporales vencidas (RN-12, CU-01 6b)
    await this.reservasRepository.cancelarReservasPendientesVencidas();

    const f = await this.reservasRepository.obtenerDetallePorId(id);
    if (!f) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    if (f.clienteId !== clienteId) {
      throw new ForbiddenException({
        error: {
          code: 'NO_AUTORIZADO',
          message: 'No tienes permiso para ver esta reserva.',
        },
      });
    }

    return {
      id: f.id,
      clienteId: f.clienteId,
      peluqueroId: f.peluqueroId,
      servicioId: f.servicioId,
      fechaHoraInicio: new Date(f.fechaHoraInicio).toISOString(),
      fechaHoraFin: new Date(f.fechaHoraFin).toISOString(),
      estado: f.estado,
      precioSnapshot: f.precioSnapshot,
      duracionSnapshotMinutos: f.duracionSnapshotMinutos,
      reprogramadaAt: f.reprogramadaAt ? new Date(f.reprogramadaAt).toISOString() : null,
      contadorReprogramaciones: Number(f.contadorReprogramaciones ?? 0),
      createdAt: new Date(f.createdAt).toISOString(),
      updatedAt: new Date(f.updatedAt).toISOString(),
      servicio: {
        id: f.servicioId,
        nombre: f.servicioNombre,
        descripcion: f.servicioDescripcion || undefined,
        duracionMinutos: f.servicioDuracionMinutos,
      },
      peluquero: {
        id: f.peluqueroId,
        nombre: f.peluqueroNombre,
        especialidad: f.peluqueroEspecialidad || 'Estilista Profesional',
        fotoUrl: f.peluqueroFotoUrl || undefined,
      },
      pago: f.pagoId
        ? {
            id: f.pagoId,
            estado: f.pagoEstado,
            montoAbono: f.pagoMontoAbono,
            saldoPendiente: f.pagoSaldoPendiente,
            medioPago: f.pagoMedioPago,
            culqiChargeId: f.pagoCulqiChargeId,
          }
        : null,
    };
  }

  /**
   * Cancela una reserva del cliente con validación de plazo (RN-05) y reembolso automático de abono (RN-14, CU-08, T-051).
   */
  async cancelar(
    reservaId: string,
    clienteId: string,
  ): Promise<CancelacionReservaResponse> {
    const reserva = await this.reservasRepository.buscarPorId(reservaId);
    if (!reserva) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    if (reserva.cliente_id !== clienteId) {
      throw new ForbiddenException({
        error: {
          code: 'NO_AUTORIZADO',
          message: 'No tienes permiso para cancelar esta reserva.',
        },
      });
    }

    if (reserva.estado === 'CANCELADA') {
      const pagoExistente = await this.pagosRepository.buscarPorReservaId(reservaId);
      return {
        id: reservaId,
        estado: 'CANCELADA',
        mensaje: 'La reserva ya se encuentra cancelada.',
        reembolso: pagoExistente?.culqi_refund_id
          ? {
              aplicado: true,
              montoAbonoReembolsado: pagoExistente.monto_abono,
              culqiRefundId: pagoExistente.culqi_refund_id,
            }
          : null,
      };
    }

    if (reserva.estado === 'COMPLETADA' || reserva.estado === 'NO_SHOW') {
      throw new BadRequestException({
        error: {
          code: 'RESERVA_INMUTABLE',
          message: 'No se puede cancelar una cita que ya ha finalizado.',
        },
      });
    }

    // 1. Validar plazo de cancelación y política tardía (RN-05, T-073)
    const config = await this.configuracionService.obtenerConfiguracionAdmin();
    const limiteHoras = config.limiteCancelacionHoras;
    const fechaInicio = new Date(reserva.fecha_hora_inicio);
    const ahora = new Date();
    const diferenciaMs = fechaInicio.getTime() - ahora.getTime();
    const limiteMs = limiteHoras * 60 * 60 * 1000;
    const esTardia = diferenciaMs < limiteMs;

    if (esTardia && config.accionCancelacionTardia === 'BLOQUEAR') {
      throw new BadRequestException({
        error: {
          code: 'FUERA_DE_PLAZO_CANCELACION',
          message: `El plazo para cancelar online es de hasta ${limiteHoras} horas antes de la cita. Para cambios de último momento, por favor contacta directamente al local.`,
        },
      });
    }

    // 2. Revisar pago asociado y calcular desglose de retención/reembolso
    const pago = await this.pagosRepository.buscarPorReservaId(reservaId);
    const montoAbono = pago ? Number(pago.monto_abono) : 0;
    const desglose = this.configuracionService.calcularDesgloseCancelacion(
      montoAbono,
      esTardia,
      config,
    );

    let reembolsoInfo: {
      aplicado: boolean;
      montoAbonoReembolsado: string;
      culqiRefundId?: string;
      tipo?: 'ANULACION' | 'DEVOLUCION' | 'RETENCION_TOTAL';
      mensaje?: string;
    } | null = null;

    if (pago && (pago.estado === 'REEMBOLSADO' || pago.estado === 'ANULADO' || pago.culqi_refund_id)) {
      const estadoFinal = pago.estado === 'ANULADO' ? 'ANULADO' : 'REEMBOLSADO';
      await this.pagosRepository.marcarReembolsadoConReserva(
        pago.id,
        reservaId,
        pago.culqi_refund_id || `refund_previo_${pago.culqi_charge_id || reservaId}`,
        estadoFinal,
        desglose.montoReembolsado,
        desglose.montoRetenido,
      );
      const tipo = estadoFinal === 'ANULADO' ? 'ANULACION' : 'DEVOLUCION';
      reembolsoInfo = {
        aplicado: true,
        montoAbonoReembolsado: String(desglose.montoReembolsado),
        culqiRefundId: pago.culqi_refund_id || undefined,
        tipo,
        mensaje: tipo === 'ANULACION'
          ? 'Anulación directa de cargo completada sin costo de pasarela.'
          : 'Devolución bancaria en proceso.',
      };
    } else if (pago && pago.culqi_charge_id && desglose.montoReembolsado > 0) {
      const montoCentavos = Math.round(desglose.montoReembolsado * 100);
      try {
        const resReembolso = await this.paymentGateway.crearReembolso({
          cargoId: pago.culqi_charge_id,
          montoCentavos,
          motivo: 'solicitud_comprador',
        });

        const estadoPagoFinal = resReembolso.estado === 'ANULADO' ? 'ANULADO' : 'REEMBOLSADO';
        await this.pagosRepository.marcarReembolsadoConReserva(
          pago.id,
          reservaId,
          resReembolso.id,
          estadoPagoFinal,
          desglose.montoReembolsado,
          desglose.montoRetenido,
        );

        const tipo = resReembolso.tipo || (estadoPagoFinal === 'ANULADO' ? 'ANULACION' : 'DEVOLUCION');
        reembolsoInfo = {
          aplicado: true,
          montoAbonoReembolsado: String(desglose.montoReembolsado),
          culqiRefundId: resReembolso.id,
          tipo,
          mensaje: tipo === 'ANULACION'
            ? 'Anulación directa procesada el mismo día (fondos liberados).'
            : 'Devolución bancaria procesada.',
        };
      } catch (err: any) {
        this.logger.error(
          `Error procesando reembolso/anulación Culqi para reserva ${reservaId} (cargoId=${pago.culqi_charge_id}): ${err?.message}`,
        );
        throw err;
      }
    } else if (pago && desglose.montoReembolsado === 0 && desglose.montoRetenido > 0) {
      // Retención total (sin llamada a Culqi para evitar error 400 por 0 céntimos)
      await this.pagosRepository.marcarReembolsadoConReserva(
        pago.id,
        reservaId,
        'RETENCION_TOTAL',
        'ANULADO',
        '0.00',
        String(desglose.montoRetenido),
      );
      reembolsoInfo = {
        aplicado: true,
        montoAbonoReembolsado: '0.00',
        tipo: 'RETENCION_TOTAL',
        mensaje: desglose.mensaje,
      };
    } else {
      await this.reservasRepository.actualizarEstado(reservaId, 'CANCELADA');
    }

    // Envío asíncrono y tolerante a fallos del email de cancelación y reembolso (T-076)
    this.enviarEmailCancelacionSeguro(reservaId, {
      montoAbonado: desglose.montoAbonado,
      montoReembolsado: desglose.montoReembolsado,
      montoRetenido: desglose.montoRetenido,
      esTardia,
    }).catch((err) => {
      this.logger.error(`Error en background al enviar email de cancelación: ${err.message}`);
    });

    return {
      id: reservaId,
      estado: 'CANCELADA',
      mensaje: esTardia && config.accionCancelacionTardia === 'PERMITIR_CON_PENALIZACION'
        ? 'Reserva cancelada con retención por penalización tardía.'
        : 'La reserva ha sido cancelada exitosamente.',
      reembolso: reembolsoInfo,
      desglose,
    };
  }

  /**
   * Reprograma una reserva del cliente (F-13, CU-07, RN-05, T-052):
   * 1. Valida propiedad de la reserva (IDOR) y estado vigente.
   * 2. Valida que falten más de limite_cancelacion_horas (RN-05).
   * 3. Cancela y reembolsa la reserva original (T-051).
   * 4. Crea la nueva reserva en PENDIENTE_PAGO vinculada mediante reserva_origen_id.
   */
  async reprogramar(
    reservaId: string,
    clienteId: string,
    dto: ReprogramarReservaDto,
  ): Promise<ReprogramacionReservaResponse> {
    const reservaOriginal = await this.reservasRepository.buscarPorId(reservaId);
    if (!reservaOriginal) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    if (reservaOriginal.cliente_id !== clienteId) {
      throw new ForbiddenException({
        error: {
          code: 'NO_AUTORIZADO',
          message: 'No tienes permiso para reprogramar esta reserva.',
        },
      });
    }

    if (reservaOriginal.estado === 'CANCELADA') {
      throw new BadRequestException({
        error: {
          code: 'RESERVA_YA_CANCELADA',
          message: 'No se puede reprogramar una reserva que ya está cancelada.',
        },
      });
    }

    if (
      reservaOriginal.estado === 'COMPLETADA' ||
      reservaOriginal.estado === 'NO_SHOW'
    ) {
      throw new BadRequestException({
        error: {
          code: 'RESERVA_INMUTABLE',
          message: 'No se puede reprogramar una cita que ya ha finalizado.',
        },
      });
    }

    // 0. Validar límite máximo de reprogramaciones permitidas
    const maxReprogramaciones =
      await this.reservasRepository.obtenerMaxReprogramaciones();
    const conteoActual = Number(reservaOriginal.contador_reprogramaciones ?? 0);
    if (conteoActual >= maxReprogramaciones) {
      throw new BadRequestException({
        error: {
          code: 'LIMITE_REPROGRAMACIONES_ALCANZADO',
          message: `Has alcanzado el límite máximo de ${maxReprogramaciones} reprogramación(es) permitida(s) para esta cita. Para cambios adicionales, por favor contacta directamente al local.`,
        },
      });
    }

    // 1. Validar plazo de reprogramación (RN-05)
    const limiteHoras =
      await this.reservasRepository.obtenerLimiteCancelacionHoras();
    const fechaInicio = new Date(reservaOriginal.fecha_hora_inicio);
    const ahora = new Date();
    const diferenciaMs = fechaInicio.getTime() - ahora.getTime();
    const limiteMs = limiteHoras * 60 * 60 * 1000;

    if (diferenciaMs < limiteMs) {
      throw new BadRequestException({
        error: {
          code: 'FUERA_DE_PLAZO_CANCELACION',
          message: `El plazo para reprogramar online es de hasta ${limiteHoras} horas antes de la cita. Para cambios de último momento, por favor contacta directamente al local.`,
        },
      });
    }

    // 2. Resolver y validar servicio y peluquero para la nueva cita (CU-07)
    const nuevoServicioId = dto.servicioId ?? reservaOriginal.servicio_id;
    const servicio = await this.reservasRepository.obtenerServicioActivo(
      nuevoServicioId,
    );
    if (!servicio) {
      throw new NotFoundException({
        error: {
          code: 'SERVICIO_NO_ENCONTRADO',
          message: 'El servicio solicitado no existe o no está activo.',
        },
      });
    }

    const inicio = new Date(dto.fechaHoraInicio);
    if (isNaN(inicio.getTime())) {
      throw new BadRequestException({
        error: {
          code: 'FECHA_INVALIDA',
          message: 'La fecha y hora de inicio no es válida.',
        },
      });
    }

    const nuevoPeluqueroId =
      dto.peluqueroId !== undefined
        ? (dto.peluqueroId ?? undefined)
        : reservaOriginal.peluquero_id;

    if (nuevoPeluqueroId) {
      const peluquero = await this.reservasRepository.obtenerPeluqueroActivo(
        nuevoPeluqueroId,
      );
      if (!peluquero) {
        throw new NotFoundException({
          error: {
            code: 'PELUQUERO_NO_ENCONTRADO',
            message: 'El peluquero solicitado no existe o no está activo.',
          },
        });
      }
    }

    // 3. Validar disponibilidad del nuevo horario antes de cancelar la cita original (CU-07)
    const anio = inicio.getFullYear();
    const mes = String(inicio.getMonth() + 1).padStart(2, '0');
    const dia = String(inicio.getDate()).padStart(2, '0');
    const fechaStr = `${anio}-${mes}-${dia}`;

    const bloques = await this.disponibilidadService.obtenerDisponibilidad({
      fecha: fechaStr,
      servicioId: nuevoServicioId,
      peluqueroId: nuevoPeluqueroId,
    });

    const horaInicioStr = `${String(inicio.getHours()).padStart(2, '0')}:${String(
      inicio.getMinutes(),
    ).padStart(2, '0')}`;

    const bloque = bloques.find((b) => b.horaInicio === horaInicioStr);
    const peluqueroDisponible = nuevoPeluqueroId
      ? bloque?.peluquerosDisponibles?.includes(nuevoPeluqueroId)
      : (bloque?.peluquerosDisponibles?.length ?? 0) > 0;

    // 4. Determinar peluquero final y rango horario
    const finalPeluqueroId =
      nuevoPeluqueroId ??
      bloque?.peluquerosDisponibles?.[0] ??
      reservaOriginal.peluquero_id;
    const duracionMinutos = servicio.duracion_minutos;
    const fin = new Date(inicio.getTime() + duracionMinutos * 60 * 1000);

    // 5. Actualizar horario y peluquero in-situ (Mantiene estado CONFIRMADA y el pago intacto)
    try {
      const reservaActualizada = await this.reservasRepository.actualizarHorario(
        reservaId,
        {
          fechaHoraInicio: inicio,
          fechaHoraFin: fin,
          peluqueroId: finalPeluqueroId,
          servicioId: nuevoServicioId,
          contadorReprogramaciones: conteoActual + 1,
        },
      );

      this.logger.log(
        `Reserva ${reservaId} reprogramada in-situ con éxito a ${inicio.toISOString()} con peluquero ${finalPeluqueroId}`,
      );

      return {
        id: reservaActualizada.id,
        estado: reservaActualizada.estado,
        mensaje: 'Cita reprogramada exitosamente.',
        fechaHoraInicio: inicio.toISOString(),
        fechaHoraFin: fin.toISOString(),
        peluqueroId: finalPeluqueroId,
        servicioId: nuevoServicioId,
        reprogramadaAt: reservaActualizada.reprogramada_at
          ? new Date(reservaActualizada.reprogramada_at).toISOString()
          : new Date().toISOString(),
        contadorReprogramaciones: Number(
          reservaActualizada.contador_reprogramaciones ?? conteoActual + 1,
        ),
      };
    } catch (err: any) {
      const esErrorExclusion =
        err?.code === '23P01' ||
        err?.message?.includes('23P01') ||
        err?.detail?.includes('periodo') ||
        err?.constraint === 'no_solapamiento_peluquero' ||
        err?.constraint === 'no_solapamiento_cliente';

      if (esErrorExclusion) {
        throw new ConflictException({
          error: {
            code: 'HORARIO_NO_DISPONIBLE',
            message: 'Ese horario se acaba de ocupar. Elige otro para continuar.',
          },
        });
      }

      throw err;
    }
  }

  /**
   * Intenta insertar la reserva. Si falla por el EXCLUDE CONSTRAINT (código 23P01),
   * verifica si la reserva causante del conflicto es PENDIENTE_PAGO y ya venció.
   * Si es así, la cancela y reintenta el INSERT UNA SOLA VEZ.
   * Si el conflicto persiste (reserva CONFIRMADA, PENDIENTE_PAGO activa o fallo en reintento),
   * traduce a ConflictException con code HORARIO_NO_DISPONIBLE (T-040).
   */
  private async insertarConReintentoPorVencimiento(
    datos: Insertable<ReservasTable>,
  ): Promise<Selectable<ReservasTable>> {
    try {
      return await this.reservasRepository.insertar(datos);
    } catch (err: any) {
      const esErrorExclusion =
        err?.code === '23P01' ||
        err?.message?.includes('23P01') ||
        err?.detail?.includes('periodo') ||
        err?.constraint === 'no_solapamiento_peluquero' ||
        err?.constraint === 'no_solapamiento_cliente';

      if (!esErrorExclusion) {
        throw err;
      }

      // Buscar si el conflicto fue causado por una reserva PENDIENTE_PAGO vencida
      const ventanaMinutos =
        await this.reservasRepository.obtenerVentanaReservaTemporalMinutos();
      const limiteExpiracion = new Date(Date.now() - ventanaMinutos * 60 * 1000);

      const conflictos = await this.reservasRepository.buscarConflictosPendientes({
        peluqueroId: datos.peluquero_id,
        clienteId: datos.cliente_id,
        inicio: new Date(datos.fecha_hora_inicio as Date | string),
        fin: new Date(datos.fecha_hora_fin as Date | string),
      });

      const vencidas = conflictos.filter((c) => {
        const createdAt = new Date(c.created_at as unknown as string | Date);
        return createdAt.getTime() <= limiteExpiracion.getTime();
      });

      if (vencidas.length > 0) {
        // Cancelar las reservas temporales vencidas
        for (const v of vencidas) {
          await this.reservasRepository.actualizarEstado(v.id, 'CANCELADA');
        }

        // Reintentar el INSERT UNA SOLA VEZ
        try {
          return await this.reservasRepository.insertar(datos);
        } catch (retryErr: any) {
          throw new ConflictException({
            error: {
              code: 'HORARIO_NO_DISPONIBLE',
              message: 'Ese horario se acaba de ocupar. Elige otro para continuar.',
            },
          });
        }
      }

      // Conflicto genuino (reserva CONFIRMADA, PENDIENTE_PAGO activa no vencida, o choque de cliente)
      throw new ConflictException({
        error: {
          code: 'HORARIO_NO_DISPONIBLE',
          message: 'Ese horario se acaba de ocupar. Elige otro para continuar.',
        },
      });
    }
  }

  /**
   * Envía el email de confirmación de cancelación y reembolso (T-076) de forma segura y tolerante a fallos.
   */
  async enviarEmailCancelacionSeguro(
    reservaId: string,
    info: {
      montoAbonado?: number;
      montoReembolsado?: number;
      montoRetenido?: number;
      esTardia?: boolean;
    },
  ): Promise<void> {
    try {
      const detalle = await this.reservasRepository.obtenerDetallePorId(reservaId);
      if (!detalle) {
        this.logger.warn(`No se pudo enviar email de cancelación: reserva ${reservaId} no encontrada`);
        return;
      }

      if (!detalle.clienteEmail || detalle.clienteEmail.endsWith('@invitado.sodix.local')) {
        this.logger.log(`Omitiendo envío de email de cancelación (reserva ${reservaId} sin correo de contacto)`);
        return;
      }

      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const barberiaIdEmail = getCurrentBarberiaId();
      const emailConfig = this.barberiasService
        ? await this.barberiasService.obtenerConfigEmail(barberiaIdEmail).catch(() => null)
        : null;

      const montoAbonado = info.montoAbonado ?? (detalle.pagoMontoAbono ? Number(detalle.pagoMontoAbono) : 0);
      const montoReembolsado = info.montoReembolsado ?? (detalle.pagoMontoReembolsado ? Number(detalle.pagoMontoReembolsado) : 0);
      const montoRetenido = info.montoRetenido ?? (detalle.pagoMontoRetenido ? Number(detalle.pagoMontoRetenido) : 0);

      const plantilla = resolverPlantillaEmail(emailConfig?.plantillaEmail);
      const emailGenerado = plantilla.cancelacion({
        clienteNombre: detalle.clienteNombre || 'Estimado(a) Cliente',
        clienteEmail: detalle.clienteEmail,
        reservaId: detalle.id,
        servicioNombre: detalle.servicioNombre,
        servicioDuracionMinutos: Number(detalle.servicioDuracionMinutos || detalle.duracionSnapshotMinutos),
        peluqueroNombre: detalle.peluqueroNombre,
        fechaHoraInicio: detalle.fechaHoraInicio,
        fechaHoraFin: detalle.fechaHoraFin,
        precioTotal: detalle.precioSnapshot,
        montoAbonado,
        montoReembolsado,
        montoRetenido,
        esTardia: info.esTardia,
        frontendUrl,
        barberiaNombre: emailConfig?.fromName,
        barberiaSlug: emailConfig?.slug,
      });

      const res = await this.emailService.enviar(
        detalle.clienteEmail,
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

      if (res.success) {
        this.logger.log(
          `Email de cancelación de reserva ${reservaId} enviado exitosamente a ${detalle.clienteEmail} (MessageId: ${res.messageId})`,
        );
      } else {
        this.logger.warn(
          `Fallo al entregar email de cancelación de reserva ${reservaId}: ${res.error}`,
        );
      }
    } catch (err: any) {
      this.logger.error(
        `Error no controlado al enviar email de cancelación para reserva ${reservaId}: ${err.message}`,
        err.stack,
      );
    }
  }
}
