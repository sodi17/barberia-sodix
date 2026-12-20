import { Injectable, BadRequestException, Optional } from '@nestjs/common';
import type {
  AgrupacionPeriodo,
  ComisionBarberoItemDto,
  ComisionesBarberosResponse,
  ConsultaCitasPorPeriodoInput,
  ConsultaOcupacionPeluquerosInput,
  ConsultaServiciosMasSolicitadosInput,
  ConsultaTasaNoShowInput,
  ItemOcupacionPeluqueroDto,
  ReporteCitasPorPeriodoResponse,
  ReporteOcupacionPeluquerosResponse,
  ReporteServiciosMasSolicitadosResponse,
  ReporteTasaNoShowResponse,
} from '@barberia-sodix/shared';
import { ReportesRepository } from './reportes.repository';
import { ConfiguracionService } from '../configuracion/configuracion.service';

function minutosDesdeHora(hhmm: string): number {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatearFechaISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

@Injectable()
export class ReportesService {
  constructor(
    private readonly reportesRepo: ReportesRepository,
    @Optional()
    private readonly configService?: ConfiguracionService,
  ) {}

  /**
   * Parsea y valida el rango de fechas para reportes.
   * Si la fecha hasta viene como YYYY-MM-DD, se extiende hasta el final del día (23:59:59.999).
   */
  private parsearRangoFechas(desdeStr: string, hastaStr: string): { desde: Date; hasta: Date } {
    if (!desdeStr || !hastaStr) {
      throw new BadRequestException('Los parámetros "desde" y "hasta" son obligatorios');
    }

    const desde = new Date(desdeStr.includes('T') ? desdeStr : `${desdeStr}T00:00:00.000Z`);
    let hasta: Date;

    if (hastaStr.includes('T')) {
      hasta = new Date(hastaStr);
    } else {
      hasta = new Date(`${hastaStr}T23:59:59.999Z`);
    }

    if (isNaN(desde.getTime()) || isNaN(hasta.getTime())) {
      throw new BadRequestException('El formato de las fechas "desde" o "hasta" es inválido');
    }

    if (desde > hasta) {
      throw new BadRequestException('La fecha "desde" no puede ser posterior a la fecha "hasta"');
    }

    return { desde, hasta };
  }

  /**
   * Genera el reporte de citas agrupadas por día, semana o mes (F-37, T-070).
   */
  async citasPorPeriodo(
    query: ConsultaCitasPorPeriodoInput,
  ): Promise<ReporteCitasPorPeriodoResponse> {
    const { desde, hasta } = this.parsearRangoFechas(query.desde, query.hasta);
    const agrupacion: AgrupacionPeriodo = query.agrupacion || 'dia';

    const citas = await this.reportesRepo.obtenerCitasPorPeriodo(desde, hasta, agrupacion);
    const totalCitas = citas.reduce((acc, curr) => acc + curr.total, 0);

    return {
      agrupacion,
      desde: query.desde,
      hasta: query.hasta,
      totalCitas,
      citas,
    };
  }

  /**
   * Genera el ranking de servicios más solicitados en el período (F-37, T-070).
   * Considera reservas consolidadas ('CONFIRMADA', 'COMPLETADA', 'NO_SHOW').
   */
  async serviciosMasSolicitados(
    query: ConsultaServiciosMasSolicitadosInput,
  ): Promise<ReporteServiciosMasSolicitadosResponse> {
    const { desde, hasta } = this.parsearRangoFechas(query.desde, query.hasta);
    const limite = Math.max(1, Math.min(50, Number(query.limite || 10)));

    const [filas, totalReservasPeriodo] = await Promise.all([
      this.reportesRepo.obtenerServiciosMasSolicitados(desde, hasta, limite),
      this.reportesRepo.contarTotalReservasConsolidadas(desde, hasta),
    ]);

    const servicios = filas.map((item) => {
      const porcentaje =
        totalReservasPeriodo > 0
          ? Number(((item.totalReservas / totalReservasPeriodo) * 100).toFixed(2))
          : 0;

      return {
        servicioId: item.servicioId,
        servicioNombre: item.servicioNombre,
        totalReservas: item.totalReservas,
        ingresosEstimados: Number(item.ingresosEstimados.toFixed(2)),
        duracionTotalMinutos: item.duracionTotalMinutos,
        porcentaje,
      };
    });

    return {
      desde: query.desde,
      hasta: query.hasta,
      totalReservasPeriodo,
      servicios,
    };
  }

  /**
   * Calcula la tasa de inasistencia (No-Show) en el período (F-37, T-071).
   * Denominador = Citas agendadas para atención (COMPLETADA + NO_SHOW + CONFIRMADA).
   */
  async tasaNoShow(query: ConsultaTasaNoShowInput): Promise<ReporteTasaNoShowResponse> {
    const { desde, hasta } = this.parsearRangoFechas(query.desde, query.hasta);
    const { noShow, completadas, confirmadas, totalEsperadas } =
      await this.reportesRepo.obtenerMetricasNoShow(desde, hasta);

    const tasaNoShow =
      totalEsperadas > 0 ? Number(((noShow / totalEsperadas) * 100).toFixed(2)) : 0;

    return {
      desde: query.desde,
      hasta: query.hasta,
      totalCitasEsperadas: totalEsperadas,
      totalNoShow: noShow,
      totalCompletadas: completadas,
      totalConfirmadas: confirmadas,
      tasaNoShow,
    };
  }

  /**
   * Calcula la tasa de ocupación por peluquero cruzando horario laboral disponible vs citas (F-37, T-071).
   */
  async ocupacionPorPeluquero(
    query: ConsultaOcupacionPeluquerosInput,
  ): Promise<ReporteOcupacionPeluquerosResponse> {
    const { desde, hasta } = this.parsearRangoFechas(query.desde, query.hasta);
    const peluquerosDb = await this.reportesRepo.listarPeluqueros(query.peluqueroId);

    if (peluquerosDb.length === 0) {
      return {
        desde: query.desde,
        hasta: query.hasta,
        totalMinutosDisponibles: 0,
        totalMinutosOcupados: 0,
        tasaOcupacionPromedio: 0,
        peluqueros: [],
      };
    }

    const peluqueroIds = peluquerosDb.map((p) => p.id);
    const desdeStr = formatearFechaISO(desde);
    const hastaStr = formatearFechaISO(hasta);

    const [mapaOcupados, horariosLaborales, excepciones] = await Promise.all([
      this.reportesRepo.obtenerMinutosOcupadosPorPeluquero(desde, hasta, query.peluqueroId),
      this.reportesRepo.obtenerHorariosLaborales(peluqueroIds),
      this.reportesRepo.obtenerExcepcionesRango(desdeStr, hastaStr, peluqueroIds),
    ]);

    // Generar lista de días en el rango
    const fechasRango: Date[] = [];
    const fechaActual = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate()));
    const fechaLimite = new Date(Date.UTC(hasta.getUTCFullYear(), hasta.getUTCMonth(), hasta.getUTCDate()));

    while (fechaActual <= fechaLimite) {
      fechasRango.push(new Date(fechaActual));
      fechaActual.setUTCDate(fechaActual.getUTCDate() + 1);
    }

    const resultadoPeluqueros: ItemOcupacionPeluqueroDto[] = peluquerosDb.map((p) => {
      const horariosPeluquero = horariosLaborales.filter((h) => h.peluquero_id === p.id);
      let minutosDisponiblesTotal = 0;

      for (const f of fechasRango) {
        const diaSemana = f.getUTCDay(); // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
        const fechaStr = formatearFechaISO(f);

        // Buscar excepciones aplicables a este día
        const excepcionEspecifica = excepciones.find(
          (e) => e.peluquero_id === p.id && formatearFechaISO(new Date(e.fecha)) === fechaStr,
        );
        const excepcionGlobal = excepciones.find(
          (e) => !e.peluquero_id && formatearFechaISO(new Date(e.fecha)) === fechaStr,
        );

        const excepcion = excepcionEspecifica || excepcionGlobal;

        if (excepcion) {
          if (excepcion.tipo === 'CIERRE') {
            // Feriado o día bloqueado: 0 minutos disponibles
            continue;
          } else if (excepcion.tipo === 'HORARIO_ESPECIAL' && excepcion.hora_inicio && excepcion.hora_fin) {
            const minInicio = minutosDesdeHora(excepcion.hora_inicio);
            const minFin = minutosDesdeHora(excepcion.hora_fin);
            if (minFin > minInicio) {
              minutosDisponiblesTotal += minFin - minInicio;
            }
            continue;
          }
        }

        // Si no hay excepción que altere el día, sumar bloques regulares del horario laboral
        const bloquesDia = horariosPeluquero.filter((h) => h.dia_semana === diaSemana);
        for (const b of bloquesDia) {
          const minInicio = minutosDesdeHora(b.hora_inicio);
          const minFin = minutosDesdeHora(b.hora_fin);
          if (minFin > minInicio) {
            minutosDisponiblesTotal += minFin - minInicio;
          }
        }
      }

      const datosOcupado = mapaOcupados.get(p.id) || { minutosOcupados: 0, totalReservas: 0 };
      const minutosOcupados = datosOcupado.minutosOcupados;
      const totalReservas = datosOcupado.totalReservas;

      const tasaOcupacion =
        minutosDisponiblesTotal > 0
          ? Math.min(100, Number(((minutosOcupados / minutosDisponiblesTotal) * 100).toFixed(2)))
          : 0;

      return {
        peluqueroId: p.id,
        peluqueroNombre: p.nombre,
        minutosDisponibles: minutosDisponiblesTotal,
        minutosOcupados,
        totalReservas,
        tasaOcupacion,
      };
    });

    const totalMinutosDisponibles = resultadoPeluqueros.reduce((acc, p) => acc + p.minutosDisponibles, 0);
    const totalMinutosOcupados = resultadoPeluqueros.reduce((acc, p) => acc + p.minutosOcupados, 0);
    const tasaOcupacionPromedio =
      totalMinutosDisponibles > 0
        ? Number(((totalMinutosOcupados / totalMinutosDisponibles) * 100).toFixed(2))
        : 0;

    return {
      desde: query.desde,
      hasta: query.hasta,
      totalMinutosDisponibles,
      totalMinutosOcupados,
      tasaOcupacionPromedio,
      peluqueros: resultadoPeluqueros,
    };
  }

  /**
   * Calcula las comisiones a pagar a cada barbero en un período según la configuración global.
   */
  async comisionesPorBarbero(
    desdeParam?: string,
    hastaParam?: string,
  ): Promise<ComisionesBarberosResponse> {
    const hoyLima = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const desdeStr = desdeParam || `${hoyLima.slice(0, 7)}-01`;
    const hastaStr = hastaParam || hoyLima;

    const desde = new Date(`${desdeStr}T00:00:00-05:00`);
    const hasta = new Date(`${hastaStr}T23:59:59.999-05:00`);

    if (isNaN(desde.getTime()) || isNaN(hasta.getTime()) || desde > hasta) {
      throw new BadRequestException('Rango de fechas inválido para comisiones.');
    }

    const [config, peluquerosDb, mapaProduccion] = await Promise.all([
      this.configService
        ? this.configService.obtenerConfiguracionAdmin()
        : Promise.resolve({
            tipoComisionBarbero: 'PORCENTAJE' as const,
            porcentajeComisionBarbero: 0,
            montoFijoComisionBarbero: 0,
          }),
      this.reportesRepo.listarPeluqueros(),
      this.reportesRepo.obtenerProduccionPorPeluquero(desde, hasta),
    ]);

    const tipo = config.tipoComisionBarbero;
    const porcentaje = config.porcentajeComisionBarbero;
    const montoFijo = config.montoFijoComisionBarbero;

    const barberos: ComisionBarberoItemDto[] = peluquerosDb.map((p) => {
      const prod = mapaProduccion.get(p.id) || {
        citasCompletadas: 0,
        citasConfirmadas: 0,
        ingresosGenerados: 0,
      };
      const totalCitas = prod.citasCompletadas + prod.citasConfirmadas;
      const ingresosGenerados = Number(prod.ingresosGenerados.toFixed(2));

      const comisionBruta =
        tipo === 'MONTO_FIJO'
          ? totalCitas * montoFijo
          : ingresosGenerados * (porcentaje / 100);
      const comisionAPagar = Number(comisionBruta.toFixed(2));
      const gananciaLocal = Number((ingresosGenerados - comisionAPagar).toFixed(2));

      return {
        peluqueroId: p.id,
        peluqueroNombre: p.nombre,
        peluqueroEmail: p.email,
        citasCompletadas: prod.citasCompletadas,
        citasConfirmadas: prod.citasConfirmadas,
        totalCitas,
        ingresosGenerados,
        comisionAPagar,
        gananciaLocal,
      };
    });

    const totalCitasComputables = barberos.reduce((acc, b) => acc + b.totalCitas, 0);
    const totalIngresosGenerados = Number(
      barberos.reduce((acc, b) => acc + b.ingresosGenerados, 0).toFixed(2),
    );
    const totalAPagarBarberos = Number(
      barberos.reduce((acc, b) => acc + b.comisionAPagar, 0).toFixed(2),
    );
    const gananciaNetaLocal = Number(
      (totalIngresosGenerados - totalAPagarBarberos).toFixed(2),
    );

    return {
      desde: desdeStr,
      hasta: hastaStr,
      reglaAplicada: {
        tipo,
        porcentaje,
        montoFijo,
      },
      totales: {
        totalCitasComputables,
        totalIngresosGenerados,
        totalAPagarBarberos,
        gananciaNetaLocal,
      },
      barberos,
    };
  }
}
