import { Injectable, NotFoundException } from '@nestjs/common';
import type { CrearExcepcionAdminInput } from '@barberia-sodix/shared';
import {
  ExcepcionesRepository,
  type FiltrosExcepciones,
  type InsertExcepcionData,
} from './excepciones.repository';
import { PeluqueroRepository } from '../empleados/peluquero.repository';

@Injectable()
export class ExcepcionesService {
  constructor(
    private readonly excepcionesRepository: ExcepcionesRepository,
    private readonly peluqueroRepository: PeluqueroRepository,
  ) {}

  /**
   * Obtiene la lista de excepciones de horario (globales y de peluqueros) (T-062, F-33).
   */
  async listarExcepciones(filtros?: FiltrosExcepciones) {
    return await this.excepcionesRepository.obtenerTodas(filtros);
  }

  /**
   * Registra una excepción de horario global o específica para un peluquero (T-062, F-33).
   * - Si peluqueroId es null o no se envía, la excepción aplica a todo el local (Feriado global).
   * - Si peluqueroId tiene un UUID, valida que el peluquero exista.
   */
  async crearExcepcion(dto: CrearExcepcionAdminInput) {
    let peluqueroId: string | null = null;

    if (dto.peluqueroId) {
      const barbero = await this.peluqueroRepository.obtenerPorId(dto.peluqueroId);
      if (!barbero) {
        throw new NotFoundException({
          error: {
            code: 'BARBER_NOT_FOUND',
            message: 'El peluquero especificado para la excepción no existe.',
          },
        });
      }
      peluqueroId = barbero.id;
    }

    // Generar lista de fechas a insertar (soporta rango fecha -> fechaFin)
    const fechas: string[] = [];
    if (dto.fechaFin && dto.fechaFin > dto.fecha) {
      const inicio = new Date(`${dto.fecha}T00:00:00Z`);
      const fin = new Date(`${dto.fechaFin}T00:00:00Z`);
      const iter = new Date(inicio);

      while (iter <= fin) {
        fechas.push(iter.toISOString().slice(0, 10));
        iter.setUTCDate(iter.getUTCDate() + 1);
      }
    } else {
      fechas.push(dto.fecha);
    }

    const filas: InsertExcepcionData[] = fechas.map((f) => ({
      peluquero_id: peluqueroId,
      fecha: f,
      tipo: dto.tipo,
      hora_inicio: dto.horaInicio || null,
      hora_fin: dto.horaFin || null,
      motivo: dto.motivo?.trim() || null,
    }));

    return await this.excepcionesRepository.crearBatch(filas);
  }

  /**
   * Elimina una excepción de horario (T-062, F-33).
   */
  async eliminarExcepcion(id: string) {
    const existente = await this.excepcionesRepository.obtenerPorId(id);
    if (!existente) {
      throw new NotFoundException({
        error: {
          code: 'EXCEPTION_NOT_FOUND',
          message: 'La excepción de horario solicitada no existe.',
        },
      });
    }

    return await this.excepcionesRepository.eliminar(id);
  }
}
