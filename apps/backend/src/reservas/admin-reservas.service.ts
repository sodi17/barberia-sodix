import * as crypto from 'crypto';
import {
  Injectable,
  Inject,
  forwardRef,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import type {
  AdminReservasResponse,
  ConsultaReservasAdminQuery,
  ItemReservaAdminDto,
  ResumenReservasAdminDto,
  CrearReservaManualAdminInput,
  ReasignarReservaAdminInput,
  ReembolsarReservaAdminInput,
  RegistrarCobroLocalInput,
} from '@barberia-sodix/shared';
import {
  AdminReservasRepository,
  type FilaReservaAdminListado,
} from './admin-reservas.repository';
import { ReservasService } from './reservas.service';
import { ReservasRepository } from './reservas.repository';
import { UsuariosRepository } from '../auth/usuarios.repository';
import { PasswordService } from '../auth/password.service';
import { ConfiguracionRepository } from '../configuracion/configuracion.repository';
import { PagosRepository } from '../payments/pagos.repository';
import {
  PAYMENT_GATEWAY,
  type IPaymentGateway,
} from '../payments/payment-gateway.interface';

@Injectable()
export class AdminReservasService {
  private readonly logger = new Logger(AdminReservasService.name);

  constructor(
    private readonly adminReservasRepo: AdminReservasRepository,
    private readonly reservasService: ReservasService,
    private readonly reservasRepo: ReservasRepository,
    private readonly usuariosRepo: UsuariosRepository,
    private readonly passwordService: PasswordService,
    private readonly configuracionRepo: ConfiguracionRepository,
    @Inject(forwardRef(() => PagosRepository))
    private readonly pagosRepo: PagosRepository,
    @Inject(forwardRef(() => PAYMENT_GATEWAY))
    private readonly paymentGateway: IPaymentGateway,
  ) {}

  /**
   * Crea una reserva manual en nombre de un cliente (F-35, F-42, RN-17, T-066).
   * - Si viene nuevoCliente, lo registra con cuenta real. Si viene clienteId, valida que exista.
   * - Reutiliza ReservasService.crear() preservando RN-01..RN-06.
   * - Respeta permitir_pago_en_local_reserva_manual de configuración.
   */
  async crearReservaManual(dto: CrearReservaManualAdminInput) {
    const pagoEnLocal = Boolean(dto.pagoEnLocal);

    // Si solicita pago en local, validar configuración ANTES de procesar
    if (pagoEnLocal) {
      const valorConfig = await this.configuracionRepo.obtenerValor(
        'permitir_pago_en_local_reserva_manual',
      );
      const permitirPagoEnLocal = valorConfig === 'true' || valorConfig === '1';

      if (!permitirPagoEnLocal) {
        throw new BadRequestException({
          error: {
            code: 'PAGO_LOCAL_NO_PERMITIDO',
            message:
              'El pago en local para reservas manuales no está habilitado en la configuración del local.',
          },
        });
      }
    }

    let clienteId = dto.clienteId;

    if (dto.nuevoCliente) {
      // Validar si el correo ya existe
      const existente = await this.usuariosRepo.buscarPorEmail(dto.nuevoCliente.email);
      if (existente) {
        throw new ConflictException({
          error: {
            code: 'EMAIL_ALREADY_EXISTS',
            message: 'El correo electrónico del cliente ya está registrado.',
          },
        });
      }

      // Generar hash de contraseña
      const rawPassword =
        dto.nuevoCliente.password || `${crypto.randomBytes(8).toString('hex')}A1!`;
      const passwordHash = await this.passwordService.hashPassword(rawPassword);

      const nuevoUsuario = await this.usuariosRepo.crear({
        nombre: dto.nuevoCliente.nombre,
        email: dto.nuevoCliente.email,
        telefono: dto.nuevoCliente.telefono || null,
        password_hash: passwordHash,
        rol: 'CLIENTE',
      });

      clienteId = nuevoUsuario.id;
    } else if (clienteId) {
      const usuario = await this.usuariosRepo.buscarPorId(clienteId);
      if (!usuario) {
        throw new NotFoundException({
          error: {
            code: 'CLIENTE_NO_ENCONTRADO',
            message: 'El cliente especificado no existe.',
          },
        });
      }
    } else {
      throw new BadRequestException({
        error: {
          code: 'CLIENTE_REQUERIDO',
          message: 'Debe especificar un clienteId o los datos de un nuevoCliente.',
        },
      });
    }

    // 1. Reutilizar ReservasService.crear() para validar y crear en PENDIENTE_PAGO
    const reservaCreada = await this.reservasService.crear(clienteId, {
      servicioId: dto.servicioId,
      peluqueroId: dto.peluqueroId,
      fechaHoraInicio: dto.fechaHoraInicio,
    });

    // 2. Si es pago en local (ya validado): marcar CONFIRMADA y registrar pago
    if (pagoEnLocal) {
      const cobrarAlCrear = dto.cobrarAlCrear !== false;
      const medioPago = (dto.medioPago || 'EFECTIVO') as any;

      if (cobrarAlCrear) {
        const pago = await this.pagosRepo.crear(
          reservaCreada.id,
          reservaCreada.precioSnapshot,
          '0.00',
          medioPago,
        );

        await this.pagosRepo.marcarAprobadoConReserva(
          pago.id,
          reservaCreada.id,
          'MANUAL_LOCAL',
        );

        return {
          ...reservaCreada,
          estado: 'CONFIRMADA',
          pago: {
            id: pago.id,
            montoAbono: reservaCreada.precioSnapshot,
            saldoPendiente: '0.00',
            medioPago,
            estado: 'APROBADO',
          },
        };
      }

      // Reserva confirmada pero con pago pendiente al llegar a la barbería
      await this.reservasRepo.actualizarEstado(reservaCreada.id, 'CONFIRMADA');
      const pagoPendiente = await this.pagosRepo.crear(
        reservaCreada.id,
        '0.00',
        reservaCreada.precioSnapshot,
        medioPago,
      );

      return {
        ...reservaCreada,
        estado: 'CONFIRMADA',
        pago: {
          id: pagoPendiente.id,
          montoAbono: '0.00',
          saldoPendiente: reservaCreada.precioSnapshot,
          medioPago,
          estado: 'PENDIENTE',
        },
      };
    }

    // Si no es pago en local, queda en PENDIENTE_PAGO para Culqi
    return reservaCreada;
  }

  /**
   * Registra el cobro en persona (Efectivo, Yape o Tarjeta) del saldo pendiente de una reserva.
   */
  async registrarCobroLocal(
    reservaId: string,
    dto: RegistrarCobroLocalInput,
    adminUsuarioId?: string,
  ) {
    const reserva = await this.adminReservasRepo.obtenerDetalleReserva(reservaId);
    if (!reserva) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva especificada no existe.',
        },
      });
    }

    if (reserva.estado === 'CANCELADA' || reserva.estado === 'NO_SHOW') {
      throw new BadRequestException({
        error: {
          code: 'ESTADO_INVALIDO',
          message: `No se puede cobrar una reserva en estado ${reserva.estado}.`,
        },
      });
    }

    const saldoActual = reserva.pagoId
      ? Number(reserva.pagoSaldoPendiente || 0)
      : Number(reserva.precioSnapshot);

    if (saldoActual <= 0) {
      throw new BadRequestException({
        error: {
          code: 'SIN_SALDO_PENDIENTE',
          message: 'Esta reserva ya se encuentra pagada al 100%.',
        },
      });
    }

    const resultado = await this.pagosRepo.registrarCobroLocalAtomico({
      reservaId,
      precioSnapshot: String(reserva.precioSnapshot),
      medioPago: dto.medioPago,
      nota: dto.nota,
      registradoPorId: adminUsuarioId,
    });

    const detalleActualizado =
      await this.adminReservasRepo.obtenerDetalleReserva(reservaId);

    return {
      reserva: detalleActualizado ? this.mapearItemReserva(detalleActualizado) : null,
      cobro: resultado,
    };
  }

  /**
   * Reasigna el peluquero de una reserva existente (F-34, T-067).
   * - Respeta EXCLUDE CONSTRAINT no_solapamiento_peluquero capturando error 23P01.
   */
  async reasignarPeluquero(
    reservaId: string,
    dto: ReasignarReservaAdminInput,
  ): Promise<ItemReservaAdminDto> {
    // 1. Verificar existencia de la reserva
    const reserva = await this.adminReservasRepo.obtenerDetalleReserva(reservaId);
    if (!reserva) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva especificada no existe.',
        },
      });
    }

    // 2. Validar que la reserva no esté en estado inmutable (RN-07)
    if (
      reserva.estado === 'COMPLETADA' ||
      reserva.estado === 'CANCELADA' ||
      reserva.estado === 'NO_SHOW'
    ) {
      throw new BadRequestException({
        error: {
          code: 'RESERVA_NO_REASIGNABLE',
          message:
            'No se puede reasignar una reserva que ya ha sido completada, cancelada o marcada como no-show.',
        },
      });
    }

    // 3. Validar existencia y rol del nuevo peluquero
    const peluquero = await this.usuariosRepo.buscarPorId(dto.peluqueroId);
    if (!peluquero || peluquero.rol !== 'PELUQUERO' || !peluquero.activo) {
      throw new NotFoundException({
        error: {
          code: 'PELUQUERO_NO_ENCONTRADO',
          message: 'El peluquero especificado no existe o no está activo.',
        },
      });
    }

    // 4. Si ya está asignado al mismo peluquero, retornar directamente
    if (reserva.peluqueroId === dto.peluqueroId) {
      return this.mapearItemReserva(reserva);
    }

    // 5. Ejecutar actualización en BD capturando colisiones de EXCLUDE CONSTRAINT (23P01)
    try {
      await this.adminReservasRepo.reasignarPeluquero(reservaId, dto.peluqueroId);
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
            code: 'PELUQUERO_NO_DISPONIBLE',
            message:
              'El peluquero seleccionado ya tiene una cita reservada en ese horario.',
          },
        });
      }

      throw err;
    }

    // 6. Obtener y retornar la reserva actualizada
    const reservaActualizada =
      await this.adminReservasRepo.obtenerDetalleReserva(reservaId);
    return this.mapearItemReserva(reservaActualizada!);
  }

  /**
   * Cancela una reserva por el Administrador sin restricción de plazo (RN-05) y sin reembolso automático (T-068).
   */
  async cancelarReservaAdmin(reservaId: string) {
    const reserva = await this.reservasRepo.buscarPorId(reservaId);
    if (!reserva) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    if (reserva.estado === 'CANCELADA') {
      return {
        id: reservaId,
        estado: 'CANCELADA',
        mensaje: 'La reserva ya se encuentra cancelada.',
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

    await this.reservasRepo.actualizarEstado(reservaId, 'CANCELADA');

    this.reservasService.enviarEmailCancelacionSeguro(reservaId, {}).catch((err) => {
      this.logger.error(`Error enviando email de cancelación admin: ${err.message}`);
    });

    return {
      id: reservaId,
      estado: 'CANCELADA',
      mensaje: 'Reserva cancelada exitosamente por el administrador.',
    };
  }

  /**
   * Procesa un reembolso manual de una reserva ya pagada (F-40, RN-14, T-068).
   * - Si fue pagada vía Culqi, llama a la API de Culqi (crearReembolso).
   * - Si fue pagada en local / efectivo, registra el reembolso local.
   * - Garantiza que la reserva quede en estado CANCELADA.
   */
  async reembolsarReservaAdmin(
    reservaId: string,
    dto?: ReembolsarReservaAdminInput,
  ) {
    const reserva = await this.reservasRepo.buscarPorId(reservaId);
    if (!reserva) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NO_ENCONTRADA',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    const pago = await this.pagosRepo.buscarPorReservaId(reservaId);
    if (
      !pago ||
      (pago.estado !== 'APROBADO' &&
        pago.estado !== 'REEMBOLSADO' &&
        pago.estado !== 'ANULADO')
    ) {
      throw new BadRequestException({
        error: {
          code: 'PAGO_NO_REEMBOLSABLE',
          message: 'La reserva no cuenta con un pago aprobado para reembolsar.',
        },
      });
    }

    // Si ya está reembolsado / anulado previamente (idempotencia)
    if (pago.estado === 'REEMBOLSADO' || pago.estado === 'ANULADO') {
      if (reserva.estado !== 'CANCELADA') {
        await this.reservasRepo.actualizarEstado(reservaId, 'CANCELADA');
      }
      return {
        id: reservaId,
        estado: 'CANCELADA',
        mensaje: 'El pago ya se encuentra reembolsado.',
        reembolso: {
          aplicado: true,
          montoAbonoReembolsado: pago.monto_abono,
          culqiRefundId: pago.culqi_refund_id,
          estado: pago.estado,
        },
      };
    }

    // Si tiene cargo en Culqi, procesar reembolso en pasarela
    if (pago.culqi_charge_id) {
      const montoCentavos = Math.round(Number(pago.monto_abono) * 100);
      const resReembolso = await this.paymentGateway.crearReembolso({
        cargoId: pago.culqi_charge_id,
        montoCentavos,
        motivo: dto?.motivo || 'solicitud_comprador',
      });

      const estadoPagoFinal =
        resReembolso.estado === 'ANULADO' ? 'ANULADO' : 'REEMBOLSADO';
      await this.pagosRepo.marcarReembolsadoConReserva(
        pago.id,
        reservaId,
        resReembolso.id,
        estadoPagoFinal,
      );

      this.reservasService
        .enviarEmailCancelacionSeguro(reservaId, {
          montoAbonado: Number(pago.monto_abono),
          montoReembolsado: Number(pago.monto_abono),
          montoRetenido: 0,
        })
        .catch((err) => {
          this.logger.error(`Error enviando email de reembolso admin: ${err.message}`);
        });

      return {
        id: reservaId,
        estado: 'CANCELADA',
        mensaje: 'Reembolso manual procesado exitosamente vía Culqi.',
        reembolso: {
          aplicado: true,
          montoAbonoReembolsado: pago.monto_abono,
          culqiRefundId: resReembolso.id,
          tipo: resReembolso.tipo,
          estado: estadoPagoFinal,
        },
      };
    }

    // Si fue pago local (efectivo, etc.), registrar reembolso en BD
    await this.pagosRepo.marcarReembolsadoConReserva(
      pago.id,
      reservaId,
      'reembolso_local_admin',
      'REEMBOLSADO',
    );

    this.reservasService
      .enviarEmailCancelacionSeguro(reservaId, {
        montoAbonado: Number(pago.monto_abono),
        montoReembolsado: Number(pago.monto_abono),
        montoRetenido: 0,
      })
      .catch((err) => {
        this.logger.error(`Error enviando email de reembolso admin: ${err.message}`);
      });

    return {
      id: reservaId,
      estado: 'CANCELADA',
      mensaje: 'Reembolso registrado exitosamente para pago en local.',
      reembolso: {
        aplicado: true,
        montoAbonoReembolsado: pago.monto_abono,
        culqiRefundId: 'reembolso_local_admin',
        estado: 'REEMBOLSADO',
      },
    };
  }


  /**
   * Lista reservas con búsqueda, filtros y paginación para el Administrador (F-34, T-065).
   */
  async listarReservas(
    query?: ConsultaReservasAdminQuery,
  ): Promise<AdminReservasResponse> {
    // Limpieza de reservas temporales PENDIENTE_PAGO vencidas (RN-12, CU-01 6b)
    await this.reservasRepo?.cancelarReservasPendientesVencidas?.();

    const busqueda = query?.busqueda || query?.q || undefined;
    const estado = query?.estado || undefined;
    const peluqueroId = query?.peluqueroId || undefined;
    const fechaInicio = query?.fechaInicio || query?.desde || undefined;
    const fechaFin = query?.fechaFin || query?.hasta || undefined;
    const orden = query?.orden || 'DESC';
    const limite = Number(query?.limite || query?.limit || 20);
    const pagina = Number(query?.pagina || query?.page || 1);
    const offset = (pagina - 1) * limite;

    let inicioIntervalo: Date | undefined;
    let finIntervalo: Date | undefined;

    if (fechaInicio) {
      inicioIntervalo = new Date(`${fechaInicio}T00:00:00-05:00`);
    }
    if (fechaFin) {
      finIntervalo = new Date(`${fechaFin}T23:59:59.999-05:00`);
    }

    const filtrosRepo = {
      busqueda,
      estado,
      peluqueroId,
      inicioIntervalo,
      finIntervalo,
      orden,
      limite,
      offset,
    };

    const [filas, total, filasResumen] = await Promise.all([
      this.adminReservasRepo.listarReservas(filtrosRepo),
      this.adminReservasRepo.contarReservas(filtrosRepo),
      this.adminReservasRepo.obtenerResumen(filtrosRepo),
    ]);

    const totalPaginas = Math.ceil(total / limite) || 1;

    // Mapear reservas a DTO
    const reservas: ItemReservaAdminDto[] = filas.map((fila) =>
      this.mapearItemReserva(fila),
    );

    // Calcular resumen métrico
    const resumen: ResumenReservasAdminDto = {
      total: filasResumen.length,
      pendientes: 0,
      confirmadas: 0,
      completadas: 0,
      canceladas: 0,
      noShow: 0,
      montoTotal: 0,
    };

    for (const r of filasResumen) {
      const precio = Number(r.precioSnapshot) || 0;
      resumen.montoTotal += precio;

      switch (r.estado) {
        case 'PENDIENTE_PAGO':
          resumen.pendientes++;
          break;
        case 'CONFIRMADA':
          resumen.confirmadas++;
          break;
        case 'COMPLETADA':
          resumen.completadas++;
          break;
        case 'CANCELADA':
          resumen.canceladas++;
          break;
        case 'NO_SHOW':
          resumen.noShow++;
          break;
      }
    }

    resumen.montoTotal = Number(resumen.montoTotal.toFixed(2));

    return {
      reservas,
      total,
      pagina,
      limite,
      totalPaginas,
      filtros: {
        busqueda,
        estado,
        peluqueroId,
        fechaInicio,
        fechaFin,
      },
      resumen,
    };
  }

  private mapearItemReserva(fila: FilaReservaAdminListado): ItemReservaAdminDto {
    const inicioDate =
      typeof fila.fechaHoraInicio === 'string'
        ? new Date(fila.fechaHoraInicio)
        : fila.fechaHoraInicio;
    const finDate =
      typeof fila.fechaHoraFin === 'string'
        ? new Date(fila.fechaHoraFin)
        : fila.fechaHoraFin;
    const createdDate =
      typeof fila.createdAt === 'string'
        ? new Date(fila.createdAt)
        : fila.createdAt;

    // Helper en timezone Lima (UTC-5)
    const inicioLima = new Date(inicioDate.getTime() - 5 * 60 * 60 * 1000);
    const finLima = new Date(finDate.getTime() - 5 * 60 * 60 * 1000);

    const fechaStr = inicioLima.toISOString().slice(0, 10);
    const horaInicioStr = inicioLima.toISOString().slice(11, 16);
    const horaFinStr = finLima.toISOString().slice(11, 16);

    return {
      id: fila.id,
      codigo: `RES-${fila.id.slice(0, 8).toUpperCase()}`,
      fechaHoraInicio: inicioDate.toISOString(),
      fechaHoraFin: finDate.toISOString(),
      fechaStr,
      horaInicioStr,
      horaFinStr,
      clienteId: fila.clienteId,
      clienteNombre: fila.clienteNombre,
      clienteEmail: fila.clienteEmail,
      clienteTelefono: fila.clienteTelefono,
      peluqueroId: fila.peluqueroId,
      peluqueroNombre: fila.peluqueroNombre,
      peluqueroEmail: fila.peluqueroEmail,
      servicioId: fila.servicioId,
      servicioNombre: fila.servicioNombre,
      duracionMinutos: fila.duracionSnapshotMinutos,
      precioSnapshot: Number(fila.precioSnapshot),
      estado: fila.estado as any,
      createdAt: createdDate.toISOString(),
      pago: fila.pagoId
        ? {
            id: fila.pagoId,
            montoAbono: Number(fila.pagoMontoAbono || 0),
            saldoPendiente: Number(fila.pagoSaldoPendiente || 0),
            medioPago: fila.pagoMedioPago || 'NO_ESPECIFICADO',
            estado: fila.pagoEstado || 'PENDIENTE',
          }
        : null,
    };
  }
}
