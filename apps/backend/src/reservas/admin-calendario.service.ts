import { Injectable } from '@nestjs/common';
import type {
  AdminCalendarioResponse,
  ConsultaCalendarioAdminQuery,
  ExcepcionCalendarioAdminDto,
  HorarioLaboralCalendarioAdminDto,
  PeluqueroCalendarioAdminDto,
  ReservaCalendarioAdminDto,
  ResumenCalendarioAdminDto,
  VistaCalendarioAdmin,
} from '@barberia-sodix/shared';
import {
  AdminCalendarioRepository,
  type FilaReservaCalendarioAdmin,
} from './admin-calendario.repository';

@Injectable()
export class AdminCalendarioService {
  constructor(private readonly adminCalendarioRepo: AdminCalendarioRepository) {}

  /**
   * Obtiene la vista general del calendario para el administrador (F-36, T-063).
   */
  async obtenerCalendarioGeneral(
    query?: ConsultaCalendarioAdminQuery,
  ): Promise<AdminCalendarioResponse> {
    const rango = this.resolverRangoFechas(query || {});

    const inicioIntervalo = new Date(`${rango.fechaInicio}T00:00:00-05:00`);
    const finIntervalo = new Date(`${rango.fechaFin}T23:59:59.999-05:00`);

    // Consultar datos en paralelo
    const [filasReservas, peluqueros, excepciones, horariosLaborales] =
      await Promise.all([
        this.adminCalendarioRepo.listarReservasRango(
          inicioIntervalo,
          finIntervalo,
          query?.peluqueroId,
        ),
        this.adminCalendarioRepo.listarPeluqueros(),
        this.adminCalendarioRepo.listarExcepcionesRango(
          rango.fechaInicio,
          rango.fechaFin,
        ),
        this.adminCalendarioRepo.listarHorariosLaborales(),
      ]);

    // Calcular métricas
    const resumen: ResumenCalendarioAdminDto = {
      totalReservas: filasReservas.length,
      confirmadas: 0,
      completadas: 0,
      canceladas: 0,
      noShow: 0,
      ingresosTotales: 0,
    };

    for (const fila of filasReservas) {
      const precio = Number(fila.precioSnapshot) || 0;
      switch (fila.estado) {
        case 'CONFIRMADA':
        case 'PENDIENTE_PAGO':
          resumen.confirmadas++;
          resumen.ingresosTotales += precio;
          break;
        case 'COMPLETADA':
          resumen.completadas++;
          resumen.ingresosTotales += precio;
          break;
        case 'CANCELADA':
          resumen.canceladas++;
          break;
        case 'NO_SHOW':
          resumen.noShow++;
          break;
      }
    }
    resumen.ingresosTotales = Math.round(resumen.ingresosTotales * 100) / 100;

    // Mapear reservas
    const reservas: ReservaCalendarioAdminDto[] = filasReservas.map((f) =>
      this.mapearReserva(f),
    );

    return {
      fechaInicio: rango.fechaInicio,
      fechaFin: rango.fechaFin,
      fechaRef: rango.fechaRef,
      vista: rango.vista,
      peluqueros,
      reservas,
      excepciones: excepciones.map((e) => ({
        id: e.id,
        peluqueroId: e.peluqueroId,
        fecha:
          typeof e.fecha === 'string'
            ? e.fecha.slice(0, 10)
            : new Date(e.fecha).toISOString().slice(0, 10),
        tipo: e.tipo as 'CIERRE' | 'HORARIO_ESPECIAL',
        horaInicio: e.horaInicio,
        horaFin: e.horaFin,
        motivo: e.motivo,
      })),
      horariosLaborales,
      resumen,
    };
  }

  /**
   * Resuelve las fechas de inicio y fin a partir de la query del administrador.
   */
  public resolverRangoFechas(query: ConsultaCalendarioAdminQuery): {
    fechaInicio: string;
    fechaFin: string;
    fechaRef: string;
    vista: VistaCalendarioAdmin;
  } {
    // 1. Si se proporcionan fechas explícitas desde/hasta o fechaInicio/fechaFin
    const inicioDirecto = query.desde || query.fechaInicio;
    const finDirecto = query.hasta || query.fechaFin;

    if (inicioDirecto && finDirecto) {
      const [fIni, fFin] =
        inicioDirecto <= finDirecto
          ? [inicioDirecto, finDirecto]
          : [finDirecto, inicioDirecto];
      return {
        fechaInicio: fIni,
        fechaFin: fFin,
        fechaRef: fIni,
        vista: query.vista || 'rango',
      };
    }

    // 2. Resolver fecha de referencia (hoy en UTC-5 por defecto)
    const fechaRefStr = query.fecha || this.obtenerFechaHoyLima();
    const vista: VistaCalendarioAdmin = query.vista || 'semana';

    const d = new Date(`${fechaRefStr}T12:00:00Z`);

    switch (vista) {
      case 'dia':
        return {
          fechaInicio: fechaRefStr,
          fechaFin: fechaRefStr,
          fechaRef: fechaRefStr,
          vista: 'dia',
        };

      case 'mes': {
        const year = d.getUTCFullYear();
        const month = d.getUTCMonth(); // 0..11
        const primerDia = new Date(Date.UTC(year, month, 1));
        const ultimoDia = new Date(Date.UTC(year, month + 1, 0));
        return {
          fechaInicio: primerDia.toISOString().slice(0, 10),
          fechaFin: ultimoDia.toISOString().slice(0, 10),
          fechaRef: fechaRefStr,
          vista: 'mes',
        };
      }

      case 'semana':
      default: {
        // Lunes a Domingo
        const dayOfWeek = d.getUTCDay(); // 0=Dom, 1=Lun, ..., 6=Sab
        const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        const lunes = new Date(d);
        lunes.setUTCDate(d.getUTCDate() + diffToMonday);

        const domingo = new Date(lunes);
        domingo.setUTCDate(lunes.getUTCDate() + 6);

        return {
          fechaInicio: lunes.toISOString().slice(0, 10),
          fechaFin: domingo.toISOString().slice(0, 10),
          fechaRef: fechaRefStr,
          vista: 'semana',
        };
      }
    }
  }

  private mapearReserva(fila: FilaReservaCalendarioAdmin): ReservaCalendarioAdminDto {
    const inicioDate =
      typeof fila.fechaHoraInicio === 'string'
        ? new Date(fila.fechaHoraInicio)
        : fila.fechaHoraInicio;
    const finDate =
      typeof fila.fechaHoraFin === 'string'
        ? new Date(fila.fechaHoraFin)
        : fila.fechaHoraFin;

    // Helper en timezone Lima (UTC-5)
    const inicioLima = new Date(inicioDate.getTime() - 5 * 60 * 60 * 1000);
    const finLima = new Date(finDate.getTime() - 5 * 60 * 60 * 1000);

    const fechaStr = inicioLima.toISOString().slice(0, 10);
    const horaInicioStr = inicioLima.toISOString().slice(11, 16);
    const horaFinStr = finLima.toISOString().slice(11, 16);

    return {
      id: fila.id,
      clienteId: fila.clienteId,
      clienteNombre: fila.clienteNombre,
      clienteEmail: fila.clienteEmail,
      clienteTelefono: fila.clienteTelefono,
      peluqueroId: fila.peluqueroId,
      peluqueroNombre: fila.peluqueroNombre,
      servicioId: fila.servicioId,
      servicioNombre: fila.servicioNombre,
      fechaHoraInicio: inicioDate.toISOString(),
      fechaHoraFin: finDate.toISOString(),
      fechaStr,
      horaInicioStr,
      horaFinStr,
      precioSnapshot: Number(fila.precioSnapshot),
      duracionSnapshotMinutos: fila.duracionSnapshotMinutos,
      estado: fila.estado as any,
      pago: fila.pagoId
        ? {
            id: fila.pagoId,
            montoAbono: Number(fila.pagoMontoAbono) || 0,
            saldoPendiente: Number(fila.pagoSaldoPendiente) || 0,
            medioPago: fila.pagoMedioPago || '',
            estado: fila.pagoEstado || '',
          }
        : null,
    };
  }

  private obtenerFechaHoyLima(): string {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  }
}
