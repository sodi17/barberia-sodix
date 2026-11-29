import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import type {
  CrearPeluqueroInput,
  ActualizarPeluqueroInput,
  ActualizarHorarioPeluqueroInput,
} from '@barberia-sodix/shared';
import { PeluqueroRepository } from './peluquero.repository';
import { PasswordService } from '../auth/password.service';

@Injectable()
export class PeluqueroService {
  constructor(
    private readonly peluqueroRepository: PeluqueroRepository,
    private readonly passwordService: PasswordService,
  ) {}

  async obtenerPeluquerosActivos() {
    return this.peluqueroRepository.obtenerPeluquerosActivos();
  }

  /**
   * Obtiene todos los peluqueros para el panel de administración (T-059, F-31).
   */
  async obtenerTodosLosPeluqueros() {
    return this.peluqueroRepository.obtenerTodosLosPeluqueros();
  }

  /**
   * Obtiene un peluquero por su ID o lanza 404 si no existe (T-060, F-31).
   */
  async obtenerPorId(id: string) {
    const peluquero = await this.peluqueroRepository.obtenerPorId(id);
    if (!peluquero) {
      throw new NotFoundException({
        error: {
          code: 'BARBER_NOT_FOUND',
          message: 'El peluquero solicitado no existe.',
        },
      });
    }
    return peluquero;
  }

  /**
   * Da de alta un nuevo peluquero en el sistema con su perfil (T-059, F-31).
   */
  async crearPeluquero(dto: CrearPeluqueroInput) {
    try {
      const passwordHash = await this.passwordService.hashPassword(dto.password);

      return await this.peluqueroRepository.crearPeluquero({
        nombre: dto.nombre,
        email: dto.email,
        passwordHash,
        telefono: dto.telefono,
        especialidad: dto.especialidad,
        bio: dto.bio,
        fotoUrl: dto.fotoUrl,
        activo: dto.activo ?? true,
      });
    } catch (err: any) {
      if (err?.code === '23505') {
        throw new ConflictException({
          error: {
            code: 'EMAIL_ALREADY_EXISTS',
            message: 'Ya existe un usuario registrado con este correo electrónico.',
          },
        });
      }
      throw err;
    }
  }

  /**
   * Actualiza los datos de un peluquero (T-060, F-31).
   */
  async actualizarPeluquero(id: string, dto: ActualizarPeluqueroInput) {
    await this.obtenerPorId(id);

    try {
      let passwordHash: string | undefined = undefined;
      if (dto.password && dto.password.trim().length >= 8) {
        passwordHash = await this.passwordService.hashPassword(dto.password);
      }

      const actualizado = await this.peluqueroRepository.actualizarPeluquero(id, {
        nombre: dto.nombre,
        email: dto.email,
        telefono: dto.telefono,
        passwordHash,
        especialidad: dto.especialidad,
        bio: dto.bio,
        fotoUrl: dto.fotoUrl,
        activo: dto.activo,
      });

      return actualizado!;
    } catch (err: any) {
      if (err?.code === '23505') {
        throw new ConflictException({
          error: {
            code: 'EMAIL_ALREADY_EXISTS',
            message: 'Ya existe un usuario registrado con este correo electrónico.',
          },
        });
      }
      throw err;
    }
  }

  /**
   * Desactiva lógicamente un peluquero (activo = false, nunca DELETE) (T-060, RN-08).
   */
  async desactivarPeluquero(id: string) {
    await this.obtenerPorId(id);
    const desactivado = await this.peluqueroRepository.desactivarPeluquero(id);
    return desactivado!;
  }

  /**
   * Obtiene los bloques de horario laboral semanal de un peluquero (T-061, F-32).
   */
  async obtenerHorario(peluqueroId: string) {
    await this.obtenerPorId(peluqueroId);
    return await this.peluqueroRepository.obtenerHorariosLaborales(peluqueroId);
  }

  /**
   * Reemplaza el horario laboral semanal completo de un peluquero (T-061, F-32).
   */
  async reemplazarHorario(
    peluqueroId: string,
    dto: ActualizarHorarioPeluqueroInput,
  ) {
    await this.obtenerPorId(peluqueroId);
    return await this.peluqueroRepository.reemplazarHorariosLaborales(
      peluqueroId,
      dto.bloques,
    );
  }
}
