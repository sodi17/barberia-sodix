import { Injectable, NotFoundException } from '@nestjs/common';
import type { CrearServicioInput, ActualizarServicioInput } from '@barberia-sodix/shared';
import { ServiciosRepository } from './servicios.repository';

@Injectable()
export class ServiciosService {
  constructor(private readonly serviciosRepository: ServiciosRepository) {}

  async obtenerServiciosActivos() {
    return this.serviciosRepository.obtenerServiciosActivos();
  }

  /**
   * Obtiene todos los servicios (activos e inactivos) para el panel de administración (T-057, F-30).
   */
  async obtenerTodosLosServicios() {
    return this.serviciosRepository.obtenerTodosLosServicios();
  }

  /**
   * Da de alta un nuevo servicio en el catálogo (T-057, F-30).
   */
  async crearServicio(dto: CrearServicioInput) {
    const precioStr =
      typeof dto.precio === 'number'
        ? dto.precio.toFixed(2)
        : Number(dto.precio).toFixed(2);

    return this.serviciosRepository.crearServicio({
      nombre: dto.nombre.trim(),
      descripcion: dto.descripcion?.trim() || null,
      duracionMinutos: dto.duracionMinutos,
      precio: precioStr,
      activo: dto.activo,
    });
  }

  /**
   * Actualiza los datos de un servicio existente (T-058, F-30).
   */
  async actualizarServicio(id: string, dto: ActualizarServicioInput) {
    const servicio = await this.serviciosRepository.obtenerPorId(id);
    if (!servicio) {
      throw new NotFoundException({
        error: {
          code: 'SERVICIO_NO_ENCONTRADO',
          message: 'El servicio solicitado no existe.',
        },
      });
    }

    const data: {
      nombre?: string;
      descripcion?: string | null;
      duracionMinutos?: number;
      precio?: string;
      activo?: boolean;
    } = {};

    if (dto.nombre !== undefined) {
      data.nombre = dto.nombre.trim();
    }
    if (dto.descripcion !== undefined) {
      data.descripcion = dto.descripcion?.trim() || null;
    }
    if (dto.duracionMinutos !== undefined) {
      data.duracionMinutos = dto.duracionMinutos;
    }
    if (dto.precio !== undefined) {
      data.precio =
        typeof dto.precio === 'number'
          ? dto.precio.toFixed(2)
          : Number(dto.precio).toFixed(2);
    }
    if (dto.activo !== undefined) {
      data.activo = dto.activo;
    }

    const actualizado = await this.serviciosRepository.actualizarServicio(id, data);
    return actualizado!;
  }

  /**
   * Desactiva lógicamente un servicio (activo = false, nunca DELETE) (T-058, RN-08).
   */
  async desactivarServicio(id: string) {
    const servicio = await this.serviciosRepository.obtenerPorId(id);
    if (!servicio) {
      throw new NotFoundException({
        error: {
          code: 'SERVICIO_NO_ENCONTRADO',
          message: 'El servicio solicitado no existe.',
        },
      });
    }

    const desactivado = await this.serviciosRepository.desactivarServicio(id);
    return desactivado!;
  }
}

