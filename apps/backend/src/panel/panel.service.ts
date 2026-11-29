import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ActualizarPerfilPeluqueroInput,
  ConsultaAgendaQuery,
  CrearBloqueoInput,
  VistaAgenda,
} from '@barberia-sodix/shared';
import { PanelRepository, type FilaAgendaReserva } from './panel.repository';

export interface ClienteAgendaDto {
  id: string;
  nombre: string;
  telefono: string;
  email: string;
}

export interface ServicioAgendaDto {
  id: string;
  nombre: string;
  descripcion?: string | null;
  duracionMinutos: number;
  precio: string;
}

export interface PagoAgendaDto {
  id: string;
  estado: string;
  montoAbono: string;
  saldoPendiente: string;
  medioPago: string;
  culqiChargeId?: string | null;
}

export interface CitaAgendaDto {
  id: string;
  fechaHoraInicio: string; // ISO 8601 UTC
  fechaHoraFin: string;    // ISO 8601 UTC
  horaInicio: string;      // "HH:mm" en hora local Lima
  horaFin: string;         // "HH:mm" en hora local Lima
  duracionMinutos: number;
  estado: string;
  precioSnapshot: string;
  reprogramadaAt: string | null;
  cliente: ClienteAgendaDto;
  servicio: ServicioAgendaDto;
  pago: PagoAgendaDto | null;
}

export interface ResumenAgendaDto {
  totalCitas: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
  noShow: number;
  ingresosTotales?: number;
}

export interface AgendaResponseDto {
  fecha: string; // "YYYY-MM-DD" de referencia
  fechaInicio: string; // "YYYY-MM-DD"
  fechaFin: string; // "YYYY-MM-DD"
  vista: 'dia' | 'semana' | 'mes' | 'rango';
  peluquero: {
    id: string;
    nombre: string;
    especialidad: string | null;
    fotoUrl: string | null;
  };
  resumen: ResumenAgendaDto;
  citas: CitaAgendaDto[];
}

export interface AccionCitaResponseDto {
  id: string;
  estado: string;
  mensaje: string;
}

export interface BloqueoResponseDto {
  id: string;
  peluqueroId: string;
  fecha: string;
  fechaFin?: string | null;
  diasBloqueados?: number;
  tipo: string;
  horaInicio: string | null;
  horaFin: string | null;
  motivo: string | null;
  mensaje: string;
}

export interface PerfilPeluqueroResponseDto {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  especialidad: string | null;
  bio: string | null;
  fotoUrl: string | null;
  mensaje?: string;
}

export interface NotificacionReservaDto {
  id: string;
  reservaId: string;
  /**
   * NOTA ACLARATORIA (T-077):
   * "codigo" NO es una columna nueva en la base de datos ni un campo persistido.
   * Es simplemente un recorte estético de los primeros 8 caracteres del UUID real
   * (id.slice(0, 8).toUpperCase()) generado en tiempo de respuesta para visualización amigable en la UI.
   */
  codigo: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  clienteEmail: string;
  servicioNombre: string;
  servicioDuracionMinutos: number;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  montoAbonado: string;
  confirmadaAt: string;
}

export interface NotificacionesResponseDto {
  total: number;
  ventanaHoras: number;
  notificaciones: NotificacionReservaDto[];
}

@Injectable()
export class PanelService {
  constructor(private readonly panelRepo: PanelRepository) {}

  /**
   * Obtiene el perfil profesional del peluquero autenticado (F-24, T-056).
   */
  async obtenerPerfil(peluqueroId: string): Promise<PerfilPeluqueroResponseDto> {
    const perfil = await this.panelRepo.obtenerPerfilPeluquero(peluqueroId);
    if (!perfil) {
      throw new NotFoundException({
        error: {
          code: 'PELUQUERO_NO_ENCONTRADO',
          message: 'El perfil del peluquero no existe.',
        },
      });
    }

    return {
      id: perfil.id,
      nombre: perfil.nombre,
      email: perfil.email,
      telefono: perfil.telefono,
      especialidad: perfil.especialidad,
      bio: perfil.bio,
      fotoUrl: perfil.fotoUrl,
    };
  }

  /**
   * Actualiza los datos profesionales del propio peluquero autenticado (F-24, T-056).
   */
  async actualizarPerfil(
    peluqueroId: string,
    dto: ActualizarPerfilPeluqueroInput,
  ): Promise<PerfilPeluqueroResponseDto> {
    const perfilExistente = await this.panelRepo.obtenerPerfilPeluquero(peluqueroId);
    if (!perfilExistente) {
      throw new NotFoundException({
        error: {
          code: 'PELUQUERO_NO_ENCONTRADO',
          message: 'El perfil del peluquero no existe.',
        },
      });
    }

    const perfilActualizado = await this.panelRepo.actualizarPerfilPeluquero(peluqueroId, {
      especialidad: dto.especialidad !== undefined ? dto.especialidad : undefined,
      bio: dto.bio !== undefined ? dto.bio : undefined,
      fotoUrl: dto.fotoUrl !== undefined ? (dto.fotoUrl?.trim() || null) : undefined,
    });

    return {
      id: perfilActualizado!.id,
      nombre: perfilActualizado!.nombre,
      email: perfilActualizado!.email,
      telefono: perfilActualizado!.telefono,
      especialidad: perfilActualizado!.especialidad,
      bio: perfilActualizado!.bio,
      fotoUrl: perfilActualizado!.fotoUrl,
      mensaje: 'Perfil profesional actualizado exitosamente.',
    };
  }

  /**
   * Obtiene la agenda para el peluquero autenticado con soporte multivista (Día, Semana, Mes, Rango) (F-20, T-053).
   * @param peluqueroId ID del peluquero extraído de forma segura desde el JWT.
   * @param query Parámetros opcionales de fecha, fechaInicio, fechaFin y vista.
   */
  async obtenerAgenda(
    peluqueroId: string,
    query?: ConsultaAgendaQuery | string,
  ): Promise<AgendaResponseDto> {
    // 1. Obtener perfil del peluquero
    const perfil = await this.panelRepo.obtenerPerfilPeluquero(peluqueroId);
    if (!perfil) {
      throw new NotFoundException({
        error: {
          code: 'PELUQUERO_NO_ENCONTRADO',
          message: 'El perfil del peluquero no existe o no tiene permisos.',
        },
      });
    }

    // 2. Normalizar query object
    const queryObj: ConsultaAgendaQuery =
      typeof query === 'string'
        ? { fecha: query }
        : query || {};

    const rango = this.resolverRangoFechas(queryObj);

    // 3. Delimitar inicio y fin del intervalo en la zona horaria de Lima (UTC-5)
    const inicioIntervalo = new Date(`${rango.fechaInicio}T00:00:00-05:00`);
    const finIntervalo = new Date(`${rango.fechaFin}T23:59:59.999-05:00`);

    // 4. Consultar citas asignadas exclusivamente al peluquero (protección anti-IDOR)
    const filas = await this.panelRepo.listarCitasPorPeluqueroYFechas(
      peluqueroId,
      inicioIntervalo,
      finIntervalo,
    );

    // 5. Calcular métricas del resumen
    const resumen: ResumenAgendaDto = {
      totalCitas: filas.length,
      confirmadas: 0,
      completadas: 0,
      canceladas: 0,
      noShow: 0,
      ingresosTotales: 0,
    };

    for (const fila of filas) {
      const precioNum = Number(fila.precioSnapshot) || 0;
      switch (fila.estado) {
        case 'CONFIRMADA':
        case 'PENDIENTE_PAGO':
          resumen.confirmadas++;
          resumen.ingresosTotales! += precioNum;
          break;
        case 'COMPLETADA':
          resumen.completadas++;
          resumen.ingresosTotales! += precioNum;
          break;
        case 'CANCELADA':
          resumen.canceladas++;
          break;
        case 'NO_SHOW':
          resumen.noShow++;
          break;
      }
    }

    // Redondear ingresos totales a 2 decimales
    resumen.ingresosTotales = Math.round(resumen.ingresosTotales! * 100) / 100;

    // 6. Mapear filas a DTO de respuesta
    const citas: CitaAgendaDto[] = filas.map((f) => this.mapearCita(f));

    return {
      fecha: rango.fechaRef,
      fechaInicio: rango.fechaInicio,
      fechaFin: rango.fechaFin,
      vista: rango.vista,
      peluquero: {
        id: perfil.id,
        nombre: perfil.nombre,
        especialidad: perfil.especialidad,
        fotoUrl: perfil.fotoUrl,
      },
      resumen,
      citas,
    };
  }

  /**
   * Alias de compatibilidad hacia atrás para obtenerAgenda.
   */
  async obtenerAgendaDelDia(
    peluqueroId: string,
    fechaParam?: string,
  ): Promise<AgendaResponseDto> {
    return await this.obtenerAgenda(peluqueroId, { fecha: fechaParam, vista: 'dia' });
  }

  /**
   * Obtiene el detalle de una cita propia del peluquero (F-21, T-054).
   * Valida IDOR: la reserva debe pertenecer al peluquero autenticado.
   */
  async obtenerDetalleCita(peluqueroId: string, citaId: string): Promise<CitaAgendaDto> {
    const fila = await this.panelRepo.obtenerCitaPorId(citaId);

    if (!fila) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NOT_FOUND',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    if (fila.peluqueroId !== peluqueroId) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'No tienes permisos para acceder a esta reserva.',
        },
      });
    }

    return this.mapearCita(fila);
  }

  /**
   * Marca una cita como COMPLETADA (F-22, RN-07, T-054).
   * Solo se permite la transición desde CONFIRMADA.
   */
  async completarCita(peluqueroId: string, citaId: string): Promise<AccionCitaResponseDto> {
    const fila = await this.panelRepo.obtenerCitaPorId(citaId);

    if (!fila) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NOT_FOUND',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    if (fila.peluqueroId !== peluqueroId) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'No tienes permisos para modificar esta reserva.',
        },
      });
    }

    if (fila.estado !== 'CONFIRMADA') {
      throw new ConflictException({
        error: {
          code: 'INVALID_STATUS_TRANSITION',
          message: `No se puede marcar como COMPLETADA una reserva en estado ${fila.estado}.`,
        },
      });
    }

    await this.panelRepo.actualizarEstadoCita(citaId, 'COMPLETADA');

    return {
      id: citaId,
      estado: 'COMPLETADA',
      mensaje: 'La cita ha sido marcada como completada exitosamente.',
    };
  }

  /**
   * Marca una cita como NO_SHOW (F-22, RN-07, T-054).
   * Solo se permite la transición desde CONFIRMADA.
   */
  async marcarNoShow(peluqueroId: string, citaId: string): Promise<AccionCitaResponseDto> {
    const fila = await this.panelRepo.obtenerCitaPorId(citaId);

    if (!fila) {
      throw new NotFoundException({
        error: {
          code: 'RESERVA_NOT_FOUND',
          message: 'La reserva solicitada no existe.',
        },
      });
    }

    if (fila.peluqueroId !== peluqueroId) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'No tienes permisos para modificar esta reserva.',
        },
      });
    }

    if (fila.estado !== 'CONFIRMADA') {
      throw new ConflictException({
        error: {
          code: 'INVALID_STATUS_TRANSITION',
          message: `No se puede marcar como NO_SHOW una reserva en estado ${fila.estado}.`,
        },
      });
    }

    await this.panelRepo.actualizarEstadoCita(citaId, 'NO_SHOW');

    return {
      id: citaId,
      estado: 'NO_SHOW',
      mensaje: 'La cita ha sido marcada como no-show (cliente no se presentó).',
    };
  }

  /**
   * Crea un bloqueo de horario propio para el peluquero (F-23, T-055).
   * Determina automáticamente tipo CIERRE o HORARIO_ESPECIAL.
   * Fuerza estrictamente peluquero_id = peluqueroId autenticado.
   */
  async crearBloqueo(peluqueroId: string, dto: CrearBloqueoInput): Promise<BloqueoResponseDto> {
    const fecha = dto.fecha.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      throw new BadRequestException({
        error: {
          code: 'FECHA_INVALIDA',
          message: 'El formato de fecha debe ser YYYY-MM-DD.',
        },
      });
    }

    const fechaFin = dto.fechaFin ? dto.fechaFin.trim() : null;
    if (fechaFin) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) {
        throw new BadRequestException({
          error: {
            code: 'FECHA_INVALIDA',
            message: 'El formato de fechaFin debe ser YYYY-MM-DD.',
          },
        });
      }
      if (fechaFin < fecha) {
        throw new BadRequestException({
          error: {
            code: 'RANGO_INVALIDO',
            message: 'La fecha de fin no puede ser anterior a la fecha de inicio.',
          },
        });
      }
    }

    // Si es un rango de múltiples días (fechaFin > fecha)
    if (fechaFin && fechaFin > fecha) {
      const dias = this.generarRangoFechas(fecha, fechaFin);
      if (dias.length > 90) {
        throw new BadRequestException({
          error: {
            code: 'RANGO_EXCESIVO',
            message: 'El rango máximo para un bloqueo continuo es de 90 días.',
          },
        });
      }

      const items = dias.map((d) => ({
        peluqueroId,
        fecha: d,
        tipo: 'CIERRE' as const,
        horaInicio: null,
        horaFin: null,
        motivo: dto.motivo?.trim() || null,
      }));

      const bloqueosCreados = await this.panelRepo.crearBloqueosEnLote(items);

      return {
        id: bloqueosCreados[0]?.id || '',
        peluqueroId,
        fecha,
        fechaFin,
        diasBloqueados: bloqueosCreados.length,
        tipo: 'CIERRE',
        horaInicio: null,
        horaFin: null,
        motivo: dto.motivo?.trim() || null,
        mensaje: `Bloqueo de rango registrado con éxito del ${fecha} al ${fechaFin} (${bloqueosCreados.length} días).`,
      };
    }

    // Bloqueo de un solo día (día completo o franja horaria)
    const tieneHoraInicio = Boolean(dto.horaInicio && dto.horaInicio.trim());
    const tieneHoraFin = Boolean(dto.horaFin && dto.horaFin.trim());

    let tipo: 'CIERRE' | 'HORARIO_ESPECIAL' = 'CIERRE';
    let horaInicio: string | null = null;
    let horaFin: string | null = null;

    if (tieneHoraInicio && tieneHoraFin) {
      tipo = 'HORARIO_ESPECIAL';
      horaInicio = dto.horaInicio!.trim();
      horaFin = dto.horaFin!.trim();
    }

    const bloqueo = await this.panelRepo.crearBloqueoHorario({
      peluqueroId, // ¡Siempre forzado al usuario autenticado!
      fecha,
      tipo,
      horaInicio,
      horaFin,
      motivo: dto.motivo?.trim() || null,
    });

    const fechaFormateada = typeof bloqueo.fecha === 'string'
      ? (bloqueo.fecha as string).slice(0, 10)
      : new Date(bloqueo.fecha).toISOString().slice(0, 10);

    return {
      id: bloqueo.id,
      peluqueroId,
      fecha: fechaFormateada,
      fechaFin: null,
      diasBloqueados: 1,
      tipo: bloqueo.tipo,
      horaInicio: bloqueo.horaInicio,
      horaFin: bloqueo.horaFin,
      motivo: bloqueo.motivo,
      mensaje: tipo === 'CIERRE'
        ? `Bloqueo de día completo (${fechaFormateada}) registrado con éxito.`
        : `Bloqueo de horario (${horaInicio} - ${horaFin}) registrado con éxito para el ${fechaFormateada}.`,
    };
  }

  /**
   * Genera una lista de fechas YYYY-MM-DD entre fechaInicio y fechaFin (inclusive).
   */
  private generarRangoFechas(fechaInicio: string, fechaFin: string): string[] {
    const [y1, m1, d1] = fechaInicio.split('-').map(Number);
    const [y2, m2, d2] = fechaFin.split('-').map(Number);
    const start = new Date(Date.UTC(y1, m1 - 1, d1, 12, 0, 0));
    const end = new Date(Date.UTC(y2, m2 - 1, d2, 12, 0, 0));
    const fechas: string[] = [];

    const current = new Date(start);
    while (current <= end) {
      fechas.push(current.toISOString().slice(0, 10));
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return fechas;
  }

  /**
   * Convierte una fila de la base de datos a un CitaAgendaDto formateado.
   */
  private mapearCita(f: FilaAgendaReserva): CitaAgendaDto {
    const inicioDate = new Date(f.fechaHoraInicio);
    const finDate = new Date(f.fechaHoraFin);

    return {
      id: f.id,
      fechaHoraInicio: inicioDate.toISOString(),
      fechaHoraFin: finDate.toISOString(),
      horaInicio: this.formatearHoraLima(inicioDate),
      horaFin: this.formatearHoraLima(finDate),
      duracionMinutos: f.duracionSnapshotMinutos,
      estado: f.estado,
      precioSnapshot: f.precioSnapshot,
      reprogramadaAt: f.reprogramadaAt ? new Date(f.reprogramadaAt).toISOString() : null,
      cliente: {
        id: f.clienteId,
        nombre: f.clienteNombre,
        telefono: f.clienteTelefono ?? '',
        email: f.clienteEmail,
      },
      servicio: {
        id: f.servicioId,
        nombre: f.servicioNombre,
        descripcion: f.servicioDescripcion,
        duracionMinutos: f.servicioDuracionMinutos,
        precio: f.servicioPrecio,
      },
      pago: f.pagoId
        ? {
            id: f.pagoId,
            estado: f.pagoEstado ?? 'PENDIENTE',
            montoAbono: f.pagoMontoAbono ?? '0.00',
            saldoPendiente: f.pagoSaldoPendiente ?? '0.00',
            medioPago: f.pagoMedioPago ?? 'TARJETA',
            culqiChargeId: f.pagoCulqiChargeId,
          }
        : null,
    };
  }

  /**
   * Obtiene la fecha actual en formato YYYY-MM-DD según la zona horaria del local (America/Lima).
   */
  private obtenerFechaHoyLima(): string {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  }

  /**
   * Resuelve el rango de fechas (YYYY-MM-DD) y la vista activa según los parámetros de consulta.
   */
  private resolverRangoFechas(query?: ConsultaAgendaQuery): {
    fechaRef: string;
    fechaInicio: string;
    fechaFin: string;
    vista: 'dia' | 'semana' | 'mes' | 'rango';
  } {
    const hoyStr = this.obtenerFechaHoyLima();

    // 1. Rango explícito con fechaInicio y fechaFin
    if (query?.fechaInicio && query?.fechaFin) {
      const fInicio = query.fechaInicio.trim();
      const fFin = query.fechaFin.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fInicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fFin)) {
        throw new BadRequestException({
          error: {
            code: 'FECHA_INVALIDA',
            message: 'El formato de fecha debe ser YYYY-MM-DD.',
          },
        });
      }
      if (fFin < fInicio) {
        throw new BadRequestException({
          error: {
            code: 'RANGO_INVALIDO',
            message: 'La fecha de fin no puede ser anterior a la fecha de inicio.',
          },
        });
      }
      return {
        fechaRef: query.fecha?.trim() || fInicio,
        fechaInicio: fInicio,
        fechaFin: fFin,
        vista: query.vista || 'rango',
      };
    }

    // 2. Fecha de referencia base
    const fechaRef = query?.fecha?.trim() || hoyStr;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaRef)) {
      throw new BadRequestException({
        error: {
          code: 'FECHA_INVALIDA',
          message: 'El formato de fecha debe ser YYYY-MM-DD.',
        },
      });
    }

    const vista = query?.vista || 'dia';

    // 3. Vista de Semana (Lunes a Domingo)
    if (vista === 'semana') {
      const [y, m, d] = fechaRef.split('-').map(Number);
      const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      const dayOfWeek = dateObj.getUTCDay(); // 0: Domingo, 1: Lunes, ...
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

      const mondayObj = new Date(dateObj);
      mondayObj.setUTCDate(dateObj.getUTCDate() + diffToMonday);

      const sundayObj = new Date(mondayObj);
      sundayObj.setUTCDate(mondayObj.getUTCDate() + 6);

      const formatYMD = (dt: Date) => dt.toISOString().slice(0, 10);

      return {
        fechaRef,
        fechaInicio: formatYMD(mondayObj),
        fechaFin: formatYMD(sundayObj),
        vista: 'semana',
      };
    }

    // 4. Vista de Mes (Primer y último día del mes)
    if (vista === 'mes') {
      const [y, m] = fechaRef.split('-').map(Number);
      const primerDia = `${y}-${String(m).padStart(2, '0')}-01`;
      const ultimoDiaNum = new Date(y, m, 0).getDate();
      const ultimoDia = `${y}-${String(m).padStart(2, '0')}-${String(ultimoDiaNum).padStart(2, '0')}`;

      return {
        fechaRef,
        fechaInicio: primerDia,
        fechaFin: ultimoDia,
        vista: 'mes',
      };
    }

    // 5. Vista de Día único
    return {
      fechaRef,
      fechaInicio: fechaRef,
      fechaFin: fechaRef,
      vista: 'dia',
    };
  }

  /**
   * Formatea una fecha a "HH:mm" en la zona horaria America/Lima.
   */
  private formatearHoraLima(date: Date): string {
    const formatter = new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return formatter.format(date);
  }

  /**
   * Obtiene las notificaciones in-app de reservas confirmadas recientes para el peluquero (T-077).
   *
   * LIMITACIÓN CONOCIDA (T-077):
   * Se utiliza `reservas.updated_at` como proxy de "recién confirmada" en una ventana de 48 horas
   * para cumplir con T-077 sin agregar tablas nuevas ni migraciones a la base de datos (enfoque liviano).
   * Cualquier UPDATE futuro sobre una reserva CONFIRMADA (no solo la confirmación inicial del pago)
   * provocará que vuelva a aparecer dentro de esta ventana de 48h.
   */
  async obtenerNotificaciones(
    peluqueroId: string,
    horasAtras: number = 48,
  ): Promise<NotificacionesResponseDto> {
    const filas = await this.panelRepo.listarReservasRecientesPorPeluquero(
      peluqueroId,
      horasAtras,
      20,
    );

    const notificaciones: NotificacionReservaDto[] = filas.map((fila) => {
      // NOTA ACLARATORIA (T-077):
      // "codigo" es simplemente un recorte visual del UUID (primeros 8 caracteres en mayúsculas),
      // NO es una columna nueva ni un campo persistido en base de datos.
      const codigo = fila.id.slice(0, 8).toUpperCase();

      return {
        id: fila.id,
        reservaId: fila.id,
        codigo,
        clienteNombre: fila.clienteNombre,
        clienteTelefono: fila.clienteTelefono,
        clienteEmail: fila.clienteEmail,
        servicioNombre: fila.servicioNombre,
        servicioDuracionMinutos: fila.servicioDuracionMinutos,
        fechaHoraInicio: fila.fechaHoraInicio.toISOString(),
        fechaHoraFin: fila.fechaHoraFin.toISOString(),
        montoAbonado: fila.pagoMontoAbono ?? fila.precioSnapshot,
        confirmadaAt: (fila.updatedAt ?? fila.fechaHoraInicio).toISOString(),
      };
    });

    return {
      total: notificaciones.length,
      ventanaHoras: horasAtras,
      notificaciones,
    };
  }
}
