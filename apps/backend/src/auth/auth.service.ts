import * as crypto from 'crypto';
import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';
import type { Kysely } from 'kysely';
import type { GuestAuthInput, LoginInput, RegisterInput } from '@barberia-sodix/shared';
import { DATABASE_CONNECTION } from '../database/kysely.provider';
import type { Database } from '../database/schema';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { UsuariosRepository } from './usuarios.repository';
import { CuentasExternasRepository } from './cuentas-externas.repository';
import { AUTH_COOKIE_NAME, CLEAR_COOKIE_OPTIONS, COOKIE_OPTIONS } from './constants';
import type { GoogleUserPayload } from './strategies/google.strategy';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly db: Kysely<Database>,
    private readonly usuariosRepository: UsuariosRepository,
    private readonly cuentasExternasRepository: CuentasExternasRepository,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  async registrar(dto: RegisterInput) {
    const password_hash = await this.passwordService.hashPassword(dto.password);

    try {
      const usuario = await this.usuariosRepository.crear({
        nombre: dto.nombre,
        email: dto.email,
        telefono: dto.telefono,
        password_hash,
        rol: 'CLIENTE',
      });

      return {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        telefono: usuario.telefono,
        rol: usuario.rol,
        createdAt: usuario.created_at,
      };
    } catch (error: any) {
      if (error?.code === '23505') {
        const constraint = error?.constraint;
        if (constraint === 'usuarios_email_key') {
          throw new ConflictException({
            error: {
              code: 'EMAIL_ALREADY_EXISTS',
              message: 'El correo electrónico ya está registrado.',
            },
          });
        }
        if (constraint === 'usuarios_telefono_key') {
          throw new ConflictException({
            error: {
              code: 'PHONE_ALREADY_EXISTS',
              message: 'El número de teléfono ya está registrado.',
            },
          });
        }
      }
      throw error;
    }
  }

  async login(dto: LoginInput, res: Response) {
    let usuario = await this.usuariosRepository.buscarPorEmail(dto.email);
    if (!usuario && typeof this.usuariosRepository.buscarPorEmailGlobal === 'function') {
      usuario = await this.usuariosRepository.buscarPorEmailGlobal(dto.email);
    }

    if (!usuario) {
      throw new UnauthorizedException({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Credenciales inválidas.',
        },
      });
    }

    const esPasswordValida = await this.passwordService.verifyPassword(
      usuario.password_hash,
      dto.password,
    );

    if (!esPasswordValida) {
      throw new UnauthorizedException({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Credenciales inválidas.',
        },
      });
    }

    if (!usuario.activo) {
      throw new UnauthorizedException({
        error: {
          code: 'ACCOUNT_DISABLED',
          message: 'Tu cuenta ha sido desactivada.',
        },
      });
    }

    const token = await this.tokenService.signToken({
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
      nombre: usuario.nombre,
      ...(usuario.barberia_id ? { barberiaId: usuario.barberia_id } : {}),
    });

    res.cookie(AUTH_COOKIE_NAME, token, COOKIE_OPTIONS);

    return {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      telefono: usuario.telefono,
      rol: usuario.rol,
      ...(usuario.barberia_id ? { barberiaId: usuario.barberia_id } : {}),
    };
  }

  async loginConGoogle(payload: GoogleUserPayload) {
    const cuentaExterna = await this.cuentasExternasRepository.buscarPorProveedorYIdExterno(
      'GOOGLE',
      payload.googleId,
    );

    let usuario: any = null;

    if (cuentaExterna) {
      usuario = await this.usuariosRepository.buscarPorId(cuentaExterna.usuario_id);
    } else {
      const usuarioExistente = await this.usuariosRepository.buscarPorEmail(payload.email);

      if (usuarioExistente) {
        if (!payload.emailVerified) {
          throw new UnauthorizedException({
            error: {
              code: 'UNVERIFIED_EMAIL',
              message:
                'El correo electrónico de Google debe estar verificado para poder vincular la cuenta.',
            },
          });
        }

        await this.cuentasExternasRepository.crear({
          usuario_id: usuarioExistente.id,
          proveedor: 'GOOGLE',
          id_externo: payload.googleId,
        });

        usuario = usuarioExistente;
      } else {
        usuario = await this.db.transaction().execute(async (trx) => {
          const nuevoUsuario = await this.usuariosRepository.crear(
            {
              nombre: payload.nombre,
              email: payload.email,
              telefono: null,
              password_hash: null,
              rol: 'CLIENTE',
            },
            trx,
          );

          await this.cuentasExternasRepository.crear(
            {
              usuario_id: nuevoUsuario.id,
              proveedor: 'GOOGLE',
              id_externo: payload.googleId,
            },
            trx,
          );

          return nuevoUsuario;
        });
      }
    }

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException({
        error: {
          code: 'ACCOUNT_DISABLED',
          message: 'Tu cuenta ha sido desactivada.',
        },
      });
    }

    const token = await this.tokenService.signToken({
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
      nombre: usuario.nombre,
      ...(usuario.barberia_id ? { barberiaId: usuario.barberia_id } : {}),
    });

    return {
      usuario,
      token,
    };
  }

  async logout(res: Response) {
    res.clearCookie(AUTH_COOKIE_NAME, CLEAR_COOKIE_OPTIONS);
    return {
      message: 'Sesión cerrada correctamente.',
    };
  }

  async ingresarComoInvitado(dto: GuestAuthInput, res: Response) {
    const nombreLimpio = dto.nombre.trim();
    const telefonoLimpio = dto.telefono.trim();
    const emailLimpio = dto.email ? dto.email.trim().toLowerCase() : '';

    // 1. Verificar si el email proporcionado ya pertenece a una cuenta registrada
    if (emailLimpio) {
      const porEmail = await this.usuariosRepository.buscarPorEmail(emailLimpio);
      if (porEmail) {
        const esCuentaInvitado =
          !porEmail.password_hash && porEmail.email.endsWith('@invitado.sodix.local');
        if (!esCuentaInvitado) {
          throw new ConflictException({
            error: {
              code: 'ACCOUNT_EXISTS',
              message:
                'Ya existe una cuenta registrada con ese correo. Inicia sesión para continuar.',
            },
          });
        }
      }
    }

    // 2. Verificar si el teléfono ya pertenece a una cuenta
    const porTelefono = await this.usuariosRepository.buscarPorTelefono(telefonoLimpio);
    let usuario: any = null;

    if (porTelefono) {
      const esInvitadoPrevio =
        !porTelefono.password_hash &&
        porTelefono.email.endsWith('@invitado.sodix.local') &&
        porTelefono.rol === 'CLIENTE';

      if (!esInvitadoPrevio) {
        throw new ConflictException({
          error: {
            code: 'ACCOUNT_EXISTS',
            message:
              'Ya existe una cuenta registrada con ese número de celular. Inicia sesión para continuar.',
          },
        });
      }

      if (!porTelefono.activo) {
        throw new UnauthorizedException({
          error: {
            code: 'ACCOUNT_DISABLED',
            message: 'Tu cuenta ha sido desactivada.',
          },
        });
      }

      usuario = await this.usuariosRepository.actualizarPerfil(porTelefono.id, {
        nombre: nombreLimpio,
        ...(emailLimpio ? { email: emailLimpio } : {}),
      });
    } else {
      const emailFinal =
        emailLimpio ||
        `invitado.${telefonoLimpio.replace(/\D/g, '')}.${crypto.randomBytes(3).toString('hex')}@invitado.sodix.local`;

      usuario = await this.usuariosRepository.crear({
        nombre: nombreLimpio,
        email: emailFinal,
        telefono: telefonoLimpio,
        password_hash: null,
        rol: 'CLIENTE',
      });
    }

    const token = await this.tokenService.signToken({
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
      nombre: usuario.nombre,
      ...(usuario.barberia_id ? { barberiaId: usuario.barberia_id } : {}),
    });

    res.cookie(AUTH_COOKIE_NAME, token, COOKIE_OPTIONS);

    return {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      telefono: usuario.telefono,
      rol: usuario.rol,
      ...(usuario.barberia_id ? { barberiaId: usuario.barberia_id } : {}),
    };
  }
}
