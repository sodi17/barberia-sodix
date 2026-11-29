import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { UpdateProfileInput } from '@barberia-sodix/shared';
import { PasswordService } from '../auth/password.service';
import { UsuariosRepository } from '../auth/usuarios.repository';

@Injectable()
export class PerfilService {
  constructor(
    private readonly usuariosRepository: UsuariosRepository,
    private readonly passwordService: PasswordService,
  ) {}

  async obtenerPerfil(usuarioId: string) {
    const usuario = await this.usuariosRepository.buscarPorId(usuarioId);
    if (!usuario) {
      throw new NotFoundException({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'Usuario no encontrado.',
        },
      });
    }

    return {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      telefono: usuario.telefono,
      rol: usuario.rol,
      createdAt: usuario.created_at,
      updatedAt: usuario.updated_at,
    };
  }

  async actualizarPerfil(usuarioId: string, dto: UpdateProfileInput) {
    const usuario = await this.usuariosRepository.buscarPorId(usuarioId);
    if (!usuario) {
      throw new NotFoundException({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'Usuario no encontrado.',
        },
      });
    }

    let nuevoHash: string | undefined = undefined;

    if (dto.newPassword) {
      if (!dto.currentPassword) {
        throw new UnauthorizedException({
          error: {
            code: 'INVALID_CURRENT_PASSWORD',
            message: 'Debe ingresar la contraseña actual para establecer una nueva contraseña.',
          },
        });
      }

      const esPasswordValida = await this.passwordService.verifyPassword(
        usuario.password_hash,
        dto.currentPassword,
      );

      if (!esPasswordValida) {
        throw new UnauthorizedException({
          error: {
            code: 'INVALID_CURRENT_PASSWORD',
            message: 'La contraseña actual es incorrecta.',
          },
        });
      }

      nuevoHash = await this.passwordService.hashPassword(dto.newPassword);
    }

    try {
      const actualizado = await this.usuariosRepository.actualizarPerfil(usuarioId, {
        nombre: dto.nombre,
        email: dto.email,
        telefono: dto.telefono,
        password_hash: nuevoHash,
      });

      if (!actualizado) {
        throw new NotFoundException({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'Usuario no encontrado.',
          },
        });
      }

      return {
        id: actualizado.id,
        nombre: actualizado.nombre,
        email: actualizado.email,
        telefono: actualizado.telefono,
        rol: actualizado.rol,
        createdAt: actualizado.created_at,
        updatedAt: actualizado.updated_at,
      };
    } catch (error: any) {
      if (error?.code === '23505') {
        const constraint = error?.constraint;
        if (constraint === 'usuarios_email_key') {
          throw new ConflictException({
            error: {
              code: 'EMAIL_ALREADY_EXISTS',
              message: 'El correo electrónico ya está registrado por otro usuario.',
            },
          });
        }
        if (constraint === 'usuarios_telefono_key') {
          throw new ConflictException({
            error: {
              code: 'PHONE_ALREADY_EXISTS',
              message: 'El número de teléfono ya está registrado por otro usuario.',
            },
          });
        }
      }
      throw error;
    }
  }
}
