import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import { getCurrentBarberiaId } from '../common/tenant-context';
import type { Database } from '../database/schema';

export interface ConsultarDisponibilidadParams {
  servicioId: string;
  fecha: string; // Formato YYYY-MM-DD
  peluqueroId?: string;
}

export interface BloqueDisponibilidad {
  horaInicio: string; // 'HH:mm'
  horaFin: string; // 'HH:mm'
  peluquerosDisponibles: string[]; // Lista de IDs de peluqueros disponibles en este bloque
}

export const GRANULARIDAD_MINUTOS = 15; // D-012

@Injectable()
export class DisponibilidadService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
  ) {}

  /**
   * Calcula los bloques de horarios disponibles para un servicio, fecha y peluquero (o todos los activos).
   * Respeta RN-01, RN-02, RN-03, RN-04, F-10, D-011 y D-012.
   */
  async obtenerDisponibilidad(
    params: ConsultarDisponibilidadParams,
  ): Promise<BloqueDisponibilidad[]> {
    const { servicioId, fecha, peluqueroId } = params;
    const barberiaId = getCurrentBarberiaId();

    // 1. Obtener y validar servicio (debe existir y estar activo)
    let srvQuery = this.db
      .selectFrom('servicios')
      .select(['id', 'duracion_minutos', 'activo'])
      .where('id', '=', servicioId)
      .where('activo', '=', true);
    if (barberiaId) srvQuery = srvQuery.where('barberia_id', '=', barberiaId);
    const servicio = await srvQuery.executeTakeFirst();

    if (!servicio) {
      throw new NotFoundException('El servicio solicitado no existe o no está activo.');
    }

    const duracionMinutos = servicio.duracion_minutos;

    // 2. Obtener parámetros de configuración (RN-03, RN-04, RN-12)
    let cfgQuery = this.db
      .selectFrom('configuracion')
      .select(['clave', 'valor'])
      .where('clave', 'in', ['anticipacion_minima_horas', 'horizonte_maximo_dias', 'ventana_reserva_temporal_minutos']);
    if (barberiaId) cfgQuery = cfgQuery.where('barberia_id', '=', barberiaId);
    const configs = await cfgQuery.execute();

    const configMap = new Map(configs.map((c) => [c.clave, c.valor]));
    const anticipacionMinimaHoras = Number(configMap.get('anticipacion_minima_horas') ?? 1);
    const horizonteMaximoDias = Number(configMap.get('horizonte_maximo_dias') ?? 60);
    const ventanaMinutos = Number(configMap.get('ventana_reserva_temporal_minutos') ?? 10);

    // 2.1 Limpiar reservas temporales PENDIENTE_PAGO vencidas para liberar slots (CU-01 6b)
    if (typeof this.db?.updateTable === 'function') {
      const limiteExpiracion = new Date(Date.now() - ventanaMinutos * 60 * 1000);
      let cleanQuery = this.db
        .updateTable('reservas')
        .set({ estado: 'CANCELADA' })
        .where('estado', '=', 'PENDIENTE_PAGO')
        .where('created_at', '<=', limiteExpiracion);
      if (barberiaId) cleanQuery = cleanQuery.where('barberia_id', '=', barberiaId);
      await cleanQuery.execute();
    }

    // 3. Validar horizonte máximo y fechas pasadas (RN-03, RN-04)
    const [year, month, day] = fecha.split('-').map(Number);
    if (!year || !month || !day) {
      return [];
    }

    const fechaSolicitada = new Date(year, month - 1, day);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const diferenciaMs = fechaSolicitada.getTime() - hoy.getTime();
    const diferenciaDias = Math.floor(diferenciaMs / (1000 * 60 * 60 * 24));

    if (diferenciaDias < 0 || diferenciaDias > horizonteMaximoDias) {
      return [];
    }

    // Día de la semana en formato 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
    const diaSemana = fechaSolicitada.getDay();

    // 4. Obtener peluqueros a evaluar (D-011)
    let peluqueros: { id: string }[] = [];
    if (peluqueroId) {
      let pelQuery = this.db
        .selectFrom('usuarios')
        .select(['id'])
        .where('id', '=', peluqueroId)
        .where('rol', '=', 'PELUQUERO')
        .where('activo', '=', true);
      if (barberiaId) pelQuery = pelQuery.where('barberia_id', '=', barberiaId);
      const peluquero = await pelQuery.executeTakeFirst();

      if (!peluquero) {
        throw new NotFoundException('El peluquero solicitado no existe o no está activo.');
      }
      peluqueros = [peluquero];
    } else {
      let pelQuery = this.db
        .selectFrom('usuarios')
        .select(['id'])
        .where('rol', '=', 'PELUQUERO')
        .where('activo', '=', true);
      if (barberiaId) pelQuery = pelQuery.where('barberia_id', '=', barberiaId);
      peluqueros = await pelQuery.execute();

      if (peluqueros.length === 0) {
        return [];
      }
    }

    // 5. Consultar excepciones de horario globales (peluquero_id IS NULL) para esta fecha
    let excGlobalQuery = this.db
      .selectFrom('excepciones_horario')
      .selectAll()
      .where('fecha', '=', fecha as any)
      .where('peluquero_id', 'is', null);
    if (barberiaId) excGlobalQuery = excGlobalQuery.where('barberia_id', '=', barberiaId);
    const excepcionesGlobales = await excGlobalQuery.execute();

    // Si hay un CIERRE global para todo el local, no hay disponibilidad para nadie
    const hayCierreGlobal = excepcionesGlobales.some((e) => e.tipo === 'CIERRE');
    if (hayCierreGlobal) {
      return [];
    }

    const horarioEspecialGlobal = excepcionesGlobales.find(
      (e) => e.tipo === 'HORARIO_ESPECIAL' && e.hora_inicio && e.hora_fin,
    );

    // Mapa para acumular disponibilidad: Map<horaInicio, { horaFin, peluqueros: Set<id> }>
    const mapaBloques = new Map<string, { horaFin: string; peluqueros: Set<string> }>();

    const ahora = new Date();
    const tiempoMinimoAnticipacion = new Date(
      ahora.getTime() + anticipacionMinimaHoras * 60 * 60 * 1000,
    );

    // 6. Evaluar disponibilidad para cada peluquero
    for (const peluquero of peluqueros) {
      // a. Consultar excepciones específicas del peluquero
      const excepcionesPeluquero = await this.db
        .selectFrom('excepciones_horario')
        .selectAll()
        .where('fecha', '=', fecha as any)
        .where('peluquero_id', '=', peluquero.id)
        .execute();

      const hayCierrePeluquero = excepcionesPeluquero.some((e) => e.tipo === 'CIERRE');
      if (hayCierrePeluquero) {
        continue;
      }

      const horarioEspecialPeluquero = excepcionesPeluquero.find(
        (e) => e.tipo === 'HORARIO_ESPECIAL' && e.hora_inicio && e.hora_fin,
      );

      // b. Determinar franjas de trabajo para el día
      let franjasTrabajo: { hora_inicio: string; hora_fin: string }[] = [];

      if (horarioEspecialPeluquero && horarioEspecialPeluquero.hora_inicio && horarioEspecialPeluquero.hora_fin) {
        franjasTrabajo = [
          {
            hora_inicio: horarioEspecialPeluquero.hora_inicio,
            hora_fin: horarioEspecialPeluquero.hora_fin,
          },
        ];
      } else if (horarioEspecialGlobal && horarioEspecialGlobal.hora_inicio && horarioEspecialGlobal.hora_fin) {
        franjasTrabajo = [
          {
            hora_inicio: horarioEspecialGlobal.hora_inicio,
            hora_fin: horarioEspecialGlobal.hora_fin,
          },
        ];
      } else {
        const horariosLaborales = await this.db
          .selectFrom('horarios_laborales')
          .select(['hora_inicio', 'hora_fin'])
          .where('peluquero_id', '=', peluquero.id)
          .where('dia_semana', '=', diaSemana)
          .orderBy('hora_inicio', 'asc')
          .execute();

        franjasTrabajo = horariosLaborales;
      }

      if (franjasTrabajo.length === 0) {
        continue;
      }

      // c. Consultar reservas activas del peluquero en esa fecha (PENDIENTE_PAGO o CONFIRMADA)
      const inicioDia = new Date(year, month - 1, day, 0, 0, 0);
      const finDia = new Date(year, month - 1, day, 23, 59, 59, 999);

      const reservas = await this.db
        .selectFrom('reservas')
        .select(['fecha_hora_inicio', 'fecha_hora_fin'])
        .where('peluquero_id', '=', peluquero.id)
        .where('estado', 'in', ['PENDIENTE_PAGO', 'CONFIRMADA'])
        .where('fecha_hora_inicio', '<=', finDia as any)
        .where('fecha_hora_fin', '>=', inicioDia as any)
        .execute();

      // d. Generar bloques candidatos con granularidad de 15 minutos (D-012)
      for (const franja of franjasTrabajo) {
        const inicioMinutos = this.timeToMinutes(franja.hora_inicio);
        const finMinutos = this.timeToMinutes(franja.hora_fin);

        for (
          let slotInicio = inicioMinutos;
          slotInicio + duracionMinutos <= finMinutos;
          slotInicio += GRANULARIDAD_MINUTOS
        ) {
          const slotFin = slotInicio + duracionMinutos;
          const horaInicioStr = this.minutesToTime(slotInicio);
          const horaFinStr = this.minutesToTime(slotFin);

          const slotInicioDate = new Date(year, month - 1, day, Math.floor(slotInicio / 60), slotInicio % 60);
          const slotFinDate = new Date(year, month - 1, day, Math.floor(slotFin / 60), slotFin % 60);

          // e. Descartar si es anterior a "ahora + anticipacion_minima_horas" (RN-03)
          if (slotInicioDate.getTime() < tiempoMinimoAnticipacion.getTime()) {
            continue;
          }

          // f. Descartar si solapa con alguna reserva existente (RN-01, RN-02)
          const solapa = reservas.some((reserva) => {
            const resInicio = new Date(reserva.fecha_hora_inicio).getTime();
            const resFin = new Date(reserva.fecha_hora_fin).getTime();
            return resInicio < slotFinDate.getTime() && resFin > slotInicioDate.getTime();
          });

          if (solapa) {
            continue;
          }

          // g. Bloque válido: agregar al mapa
          if (!mapaBloques.has(horaInicioStr)) {
            mapaBloques.set(horaInicioStr, {
              horaFin: horaFinStr,
              peluqueros: new Set([peluquero.id]),
            });
          } else {
            mapaBloques.get(horaInicioStr)!.peluqueros.add(peluquero.id);
          }
        }
      }
    }

    // 7. Formatear y ordenar la lista final de bloques
    const resultado: BloqueDisponibilidad[] = [];
    const horasOrdenadas = Array.from(mapaBloques.keys()).sort();

    for (const horaInicio of horasOrdenadas) {
      const bloque = mapaBloques.get(horaInicio)!;
      resultado.push({
        horaInicio,
        horaFin: bloque.horaFin,
        peluquerosDisponibles: Array.from(bloque.peluqueros),
      });
    }

    return resultado;
  }

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private minutesToTime(minutes: number): string {
    const h = Math.floor(minutes / 60).toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  }
}
