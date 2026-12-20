import { Injectable, BadRequestException } from '@nestjs/common';
import type {
  ActualizarConfiguracionAdminInput,
  ConfiguracionAdminDto,
  TipoAbono,
  AccionCancelacionTardia,
  TipoPenalizacionCancelacion,
  TipoComisionBarbero,
  DesgloseCancelacionDto,
} from '@barberia-sodix/shared';
import { ConfiguracionRepository } from './configuracion.repository';

export interface DesglosePago {
  montoAbono: number;
  saldoPendiente: number;
}

export interface OpcionesCalculoAbono {
  tipoAbono?: TipoAbono;
  porcentajeAbono?: number;
  montoFijoAbono?: number;
}

@Injectable()
export class ConfiguracionService {
  constructor(private readonly configRepo: ConfiguracionRepository) {}

  /**
   * Obtiene la configuración completa del local tipada (F-41, F-42, T-073).
   */
  async obtenerConfiguracionAdmin(): Promise<ConfiguracionAdminDto> {
    const mapa = await this.configRepo.obtenerTodas();

    const tipoAbono: TipoAbono =
      mapa['tipo_abono'] === 'MONTO_FIJO' ? 'MONTO_FIJO' : 'PORCENTAJE';
    const porcentajeAbono = Math.min(100, Math.max(0, Number(mapa['porcentaje_abono'] ?? 100)));
    const montoFijoAbono = Math.max(0, Number(mapa['monto_fijo_abono'] ?? 0));
    const anticipacionMinimaHoras = Math.max(0, Number(mapa['anticipacion_minima_horas'] ?? 1));
    const horizonteMaximoDias = Math.max(1, Number(mapa['horizonte_maximo_dias'] ?? 60));
    const limiteCancelacionHoras = Math.max(0, Number(mapa['limite_cancelacion_horas'] ?? 2));
    const ventanaReservaTemporalMinutos = Math.max(1, Number(mapa['ventana_reserva_temporal_minutos'] ?? 10));
    const permitirPagoEnLocalReservaManual =
      mapa['permitir_pago_en_local_reserva_manual'] !== 'false';
    const accionCancelacionTardia: AccionCancelacionTardia =
      mapa['accion_cancelacion_tardia'] === 'PERMITIR_CON_PENALIZACION'
        ? 'PERMITIR_CON_PENALIZACION'
        : 'BLOQUEAR';
    const tipoPenalizacionCancelacion: TipoPenalizacionCancelacion =
      mapa['tipo_penalizacion_cancelacion'] === 'MONTO_FIJO'
        ? 'MONTO_FIJO'
        : 'PORCENTAJE';
    const porcentajePenalizacionCancelacion = Math.min(
      100,
      Math.max(0, Number(mapa['porcentaje_penalizacion_cancelacion'] ?? 50)),
    );
    const montoFijoPenalizacionCancelacion = Math.max(
      0,
      Number(mapa['monto_fijo_penalizacion_cancelacion'] ?? 15),
    );
    const tipoComisionBarbero: TipoComisionBarbero =
      mapa['tipo_comision_barbero'] === 'MONTO_FIJO'
        ? 'MONTO_FIJO'
        : 'PORCENTAJE';
    const porcentajeComisionBarbero = Math.min(
      100,
      Math.max(0, Number(mapa['porcentaje_comision_barbero'] ?? 0)),
    );
    const montoFijoComisionBarbero = Math.max(
      0,
      Number(mapa['monto_fijo_comision_barbero'] ?? 0),
    );

    return {
      tipoAbono,
      porcentajeAbono,
      montoFijoAbono,
      anticipacionMinimaHoras,
      horizonteMaximoDias,
      limiteCancelacionHoras,
      ventanaReservaTemporalMinutos,
      permitirPagoEnLocalReservaManual,
      accionCancelacionTardia,
      tipoPenalizacionCancelacion,
      porcentajePenalizacionCancelacion,
      montoFijoPenalizacionCancelacion,
      tipoComisionBarbero,
      porcentajeComisionBarbero,
      montoFijoComisionBarbero,
    };
  }

  /**
   * Actualiza la configuración global del local validando los rangos (F-41, F-42, T-073).
   */
  async actualizarConfiguracionAdmin(
    input: ActualizarConfiguracionAdminInput,
  ): Promise<ConfiguracionAdminDto> {
    const aGuardar: Record<string, string> = {};

    if (input.tipoAbono !== undefined) {
      if (input.tipoAbono !== 'PORCENTAJE' && input.tipoAbono !== 'MONTO_FIJO') {
        throw new BadRequestException('El tipo de abono debe ser PORCENTAJE o MONTO_FIJO');
      }
      aGuardar['tipo_abono'] = input.tipoAbono;
    }

    if (input.porcentajeAbono !== undefined) {
      const p = Number(input.porcentajeAbono);
      if (isNaN(p) || p < 0 || p > 100) {
        throw new BadRequestException('El porcentaje de abono debe estar entre 0 y 100');
      }
      aGuardar['porcentaje_abono'] = String(p);
    }

    if (input.montoFijoAbono !== undefined) {
      const m = Number(input.montoFijoAbono);
      if (isNaN(m) || m < 0) {
        throw new BadRequestException('El monto fijo de abono no puede ser negativo');
      }
      aGuardar['monto_fijo_abono'] = String(m);
    }

    if (input.anticipacionMinimaHoras !== undefined) {
      const a = Number(input.anticipacionMinimaHoras);
      if (isNaN(a) || a < 0 || a > 168) {
        throw new BadRequestException('La anticipación mínima debe ser un número entre 0 y 168 horas');
      }
      aGuardar['anticipacion_minima_horas'] = String(Math.floor(a));
    }

    if (input.horizonteMaximoDias !== undefined) {
      const h = Number(input.horizonteMaximoDias);
      if (isNaN(h) || h < 1 || h > 365) {
        throw new BadRequestException('El horizonte máximo debe estar entre 1 y 365 días');
      }
      aGuardar['horizonte_maximo_dias'] = String(Math.floor(h));
    }

    if (input.limiteCancelacionHoras !== undefined) {
      const l = Number(input.limiteCancelacionHoras);
      if (isNaN(l) || l < 0 || l > 168) {
        throw new BadRequestException('El límite de cancelación debe estar entre 0 y 168 horas');
      }
      aGuardar['limite_cancelacion_horas'] = String(Math.floor(l));
    }

    if (input.ventanaReservaTemporalMinutos !== undefined) {
      const v = Number(input.ventanaReservaTemporalMinutos);
      if (isNaN(v) || v < 1 || v > 60) {
        throw new BadRequestException('La ventana temporal de reserva debe estar entre 1 y 60 minutos');
      }
      aGuardar['ventana_reserva_temporal_minutos'] = String(Math.floor(v));
    }

    if (input.permitirPagoEnLocalReservaManual !== undefined) {
      aGuardar['permitir_pago_en_local_reserva_manual'] = String(
        Boolean(input.permitirPagoEnLocalReservaManual),
      );
    }

    if (input.accionCancelacionTardia !== undefined) {
      if (
        input.accionCancelacionTardia !== 'BLOQUEAR' &&
        input.accionCancelacionTardia !== 'PERMITIR_CON_PENALIZACION'
      ) {
        throw new BadRequestException('La acción ante cancelación tardía debe ser BLOQUEAR o PERMITIR_CON_PENALIZACION');
      }
      aGuardar['accion_cancelacion_tardia'] = input.accionCancelacionTardia;
    }

    if (input.tipoPenalizacionCancelacion !== undefined) {
      if (
        input.tipoPenalizacionCancelacion !== 'PORCENTAJE' &&
        input.tipoPenalizacionCancelacion !== 'MONTO_FIJO'
      ) {
        throw new BadRequestException('El tipo de penalización debe ser PORCENTAJE o MONTO_FIJO');
      }
      aGuardar['tipo_penalizacion_cancelacion'] = input.tipoPenalizacionCancelacion;
    }

    if (input.porcentajePenalizacionCancelacion !== undefined) {
      const p = Number(input.porcentajePenalizacionCancelacion);
      if (isNaN(p) || p < 0 || p > 100) {
        throw new BadRequestException('El porcentaje de penalización debe estar entre 0 y 100');
      }
      aGuardar['porcentaje_penalizacion_cancelacion'] = String(p);
    }

    if (input.montoFijoPenalizacionCancelacion !== undefined) {
      const m = Number(input.montoFijoPenalizacionCancelacion);
      if (isNaN(m) || m < 0) {
        throw new BadRequestException('El monto fijo de penalización no puede ser negativo');
      }
      aGuardar['monto_fijo_penalizacion_cancelacion'] = String(m);
    }

    if (input.tipoComisionBarbero !== undefined) {
      if (
        input.tipoComisionBarbero !== 'PORCENTAJE' &&
        input.tipoComisionBarbero !== 'MONTO_FIJO'
      ) {
        throw new BadRequestException('El tipo de comisión debe ser PORCENTAJE o MONTO_FIJO');
      }
      aGuardar['tipo_comision_barbero'] = input.tipoComisionBarbero;
    }

    if (input.porcentajeComisionBarbero !== undefined) {
      const p = Number(input.porcentajeComisionBarbero);
      if (isNaN(p) || p < 0 || p > 100) {
        throw new BadRequestException('El porcentaje de comisión debe estar entre 0 y 100');
      }
      aGuardar['porcentaje_comision_barbero'] = String(p);
    }

    if (input.montoFijoComisionBarbero !== undefined) {
      const m = Number(input.montoFijoComisionBarbero);
      if (isNaN(m) || m < 0) {
        throw new BadRequestException('El monto fijo de comisión no puede ser negativo');
      }
      aGuardar['monto_fijo_comision_barbero'] = String(m);
    }

    await this.configRepo.actualizarValores(aGuardar);
    return await this.obtenerConfiguracionAdmin();
  }

  /**
   * Lee porcentaje_abono de la base de datos (0 a 100) (método legacy para compatibilidad).
   */
  async obtenerPorcentajeAbono(): Promise<number> {
    const raw = await this.configRepo.obtenerValor('porcentaje_abono');
    if (!raw) return 100;
    const parsed = Number(raw);
    if (isNaN(parsed) || parsed < 0 || parsed > 100) {
      return 100;
    }
    return parsed;
  }

  /**
   * Actualiza el porcentaje de abono en la base de datos (F-41).
   */
  async actualizarPorcentajeAbono(porcentaje: number): Promise<void> {
    if (porcentaje < 0 || porcentaje > 100 || isNaN(porcentaje)) {
      throw new BadRequestException('El porcentaje de abono debe ser un número entre 0 y 100');
    }
    await this.configRepo.actualizarValor('porcentaje_abono', String(porcentaje));
  }

  /**
   * Calcula monto de abono y saldo pendiente con aritmética entera segura en centavos.
   * Soporta tanto modalidad PORCENTAJE como MONTO_FIJO.
   * Garantiza que montoAbono + saldoPendiente === precioServicio exactamente.
   */
  calcularMontoAbono(
    precioServicio: number | string,
    opciones: OpcionesCalculoAbono | number = 100,
  ): DesglosePago {
    const precioNum = Number(precioServicio);
    if (isNaN(precioNum) || precioNum <= 0) {
      return { montoAbono: 0, saldoPendiente: 0 };
    }

    const precioCentavos = Math.round(precioNum * 100);

    // Compatibilidad si se pasa número directo
    if (typeof opciones === 'number') {
      const pct = Math.min(100, Math.max(0, opciones));
      const abonoCentavos = Math.round((precioCentavos * pct) / 100);
      const saldoCentavos = precioCentavos - abonoCentavos;
      return {
        montoAbono: Number((abonoCentavos / 100).toFixed(2)),
        saldoPendiente: Number((saldoCentavos / 100).toFixed(2)),
      };
    }

    const tipo = opciones.tipoAbono || 'PORCENTAJE';

    if (tipo === 'MONTO_FIJO') {
      const montoFijo = Math.max(0, Number(opciones.montoFijoAbono ?? 0));
      const montoFijoCentavos = Math.round(montoFijo * 100);
      const abonoCentavos = Math.min(precioCentavos, montoFijoCentavos);
      const saldoCentavos = precioCentavos - abonoCentavos;
      return {
        montoAbono: Number((abonoCentavos / 100).toFixed(2)),
        saldoPendiente: Number((saldoCentavos / 100).toFixed(2)),
      };
    }

    // Modo PORCENTAJE
    const pct = Math.min(100, Math.max(0, Number(opciones.porcentajeAbono ?? 100)));
    const abonoCentavos = Math.round((precioCentavos * pct) / 100);
    const saldoCentavos = precioCentavos - abonoCentavos;

    return {
      montoAbono: Number((abonoCentavos / 100).toFixed(2)),
      saldoPendiente: Number((saldoCentavos / 100).toFixed(2)),
    };
  }

  /**
   * Calcula el desglose de cancelación y reembolso aplicando la política configurada.
   * Regla de redondeo para porcentaje: Math.floor en la devolución (redondeo a favor de la barbería).
   * Garantiza que montoRetenido + montoReembolsado === montoAbonado exactamente.
   */
  calcularDesgloseCancelacion(
    montoAbono: number | string,
    esTardia: boolean,
    config: ConfiguracionAdminDto,
  ): DesgloseCancelacionDto {
    const abonoNum = Math.max(0, Number(montoAbono) || 0);

    // 1. Cancelación Anticipada: 100% de devolución siempre
    if (!esTardia) {
      return {
        esTardia: false,
        accion: 'BLOQUEAR',
        montoAbonado: abonoNum,
        montoRetenido: 0,
        montoReembolsado: abonoNum,
        porcentajeRetenido: 0,
        mensaje: 'Cancelación anticipada: se reembolsa el 100% del abono.',
      };
    }

    // 2. Cancelación Tardía
    const accion = config.accionCancelacionTardia || 'BLOQUEAR';

    if (accion === 'BLOQUEAR') {
      return {
        esTardia: true,
        accion: 'BLOQUEAR',
        montoAbonado: abonoNum,
        montoRetenido: abonoNum,
        montoReembolsado: 0,
        porcentajeRetenido: 100,
        mensaje: 'Cancelación tardía bloqueada online según la política del local.',
      };
    }

    // Modalidad PERMITIR_CON_PENALIZACION
    if (abonoNum === 0) {
      return {
        esTardia: true,
        accion: 'PERMITIR_CON_PENALIZACION',
        montoAbonado: 0,
        montoRetenido: 0,
        montoReembolsado: 0,
        porcentajeRetenido: 0,
        mensaje: 'Reserva sin abono previo cancelada sin penalización monetaria.',
      };
    }

    const tipoPenalizacion = config.tipoPenalizacionCancelacion || 'PORCENTAJE';

    if (tipoPenalizacion === 'PORCENTAJE') {
      const pct = Math.min(100, Math.max(0, Number(config.porcentajePenalizacionCancelacion ?? 50)));
      // Math.floor para redondear devolución hacia abajo a favor de la barbería
      const montoReembolsado = Math.max(0, Math.floor(abonoNum * (100 - pct) / 100));
      const montoRetenido = Number((abonoNum - montoReembolsado).toFixed(2));
      const porcentajeEfectivo = abonoNum > 0 ? Math.round((montoRetenido / abonoNum) * 100) : pct;

      return {
        esTardia: true,
        accion: 'PERMITIR_CON_PENALIZACION',
        montoAbonado: abonoNum,
        montoRetenido,
        montoReembolsado,
        porcentajeRetenido: porcentajeEfectivo,
        mensaje: `Cancelación tardía: retención del ${porcentajeEfectivo}% por fee de cancelación y reembolso neto de S/ ${montoReembolsado.toFixed(2)}.`,
      };
    }

    // Modalidad MONTO_FIJO
    const montoFijo = Math.max(0, Number(config.montoFijoPenalizacionCancelacion ?? 15));
    const montoRetenido = Math.min(abonoNum, montoFijo);
    const montoReembolsado = Number((abonoNum - montoRetenido).toFixed(2));
    const porcentajeEfectivo = abonoNum > 0 ? Math.round((montoRetenido / abonoNum) * 100) : 0;

    return {
      esTardia: true,
      accion: 'PERMITIR_CON_PENALIZACION',
      montoAbonado: abonoNum,
      montoRetenido,
      montoReembolsado,
      porcentajeRetenido: porcentajeEfectivo,
      mensaje: `Cancelación tardía: retención fija de S/ ${montoRetenido.toFixed(2)} y reembolso neto de S/ ${montoReembolsado.toFixed(2)}.`,
    };
  }
}

