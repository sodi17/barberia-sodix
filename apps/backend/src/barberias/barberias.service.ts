import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Selectable } from 'kysely';
import type {
  ActualizarCredencialesCulqiInput,
  ActualizarIdentidadBarberiaInput,
  BarberiaAdminDto,
  BarberiaPublicaDto,
  BarberiaSuperAdminItemDto,
  CrearBarberiaSuperAdminInput,
} from '@barberia-sodix/shared';
import type { BarberiasTable } from '../database/schema';
import { decryptSecret, encryptSecret } from '../common/crypto.util';
import { PasswordService } from '../auth/password.service';
import { BarberiasRepository } from './barberias.repository';

export interface CredencialesCulqiResueltas {
  publicKey: string | null;
  secretKey: string | null;
  webhookSecret: string | null;
  webhookUsername: string | null;
  webhookPassword: string | null;
}

@Injectable()
export class BarberiasService {
  constructor(
    private readonly barberiasRepo: BarberiasRepository,
    private readonly passwordService: PasswordService,
  ) {}

  private mapPublica(b: Selectable<BarberiasTable>): BarberiaPublicaDto {
    const publicKey =
      b.culqi_public_key ||
      (b.slug === 'sodix' ? process.env.CULQI_PUBLIC_KEY || null : null);

    return {
      id: b.id,
      slug: b.slug,
      nombre: b.nombre,
      logoUrl: b.logo_url,
      colorAcento: b.color_acento,
      telefono: b.telefono,
      direccion: b.direccion,
      emailContacto: b.email_contacto,
      culqiPublicKey: publicKey,
      activa: b.activa,
    };
  }

  private mapAdmin(b: Selectable<BarberiasTable>): BarberiaAdminDto {
    return {
      ...this.mapPublica(b),
      tieneCulqiSecretKey: Boolean(
        b.culqi_secret_key_enc || (b.slug === 'sodix' && process.env.CULQI_SECRET_KEY),
      ),
      tieneCulqiWebhookSecret: Boolean(
        b.culqi_webhook_secret_enc ||
          (b.slug === 'sodix' && process.env.CULQI_WEBHOOK_SECRET),
      ),
      culqiWebhookUsername:
        b.culqi_webhook_username ||
        (b.slug === 'sodix' ? process.env.CULQI_WEBHOOK_USERNAME || null : null),
      dominioCustom: b.dominio_custom,
      createdAt:
        b.created_at instanceof Date
          ? b.created_at.toISOString()
          : String(b.created_at),
    };
  }

  async obtenerPublicaPorSlug(slug: string): Promise<BarberiaPublicaDto> {
    const barberia = await this.barberiasRepo.buscarPorSlug(slug);
    if (!barberia || !barberia.activa) {
      throw new NotFoundException({
        error: {
          code: 'BARBERIA_NO_ENCONTRADA',
          message: 'La barbería solicitada no existe o está inactiva.',
        },
      });
    }
    return this.mapPublica(barberia);
  }

  async obtenerAdmin(barberiaId?: string): Promise<BarberiaAdminDto> {
    const barberia = barberiaId
      ? await this.barberiasRepo.buscarPorId(barberiaId)
      : await this.barberiasRepo.buscarSodixDefault();

    if (!barberia) {
      throw new NotFoundException({
        error: {
          code: 'BARBERIA_NO_ENCONTRADA',
          message: 'Barbería no encontrada.',
        },
      });
    }
    return this.mapAdmin(barberia);
  }

  async actualizarIdentidad(
    barberiaId: string | undefined,
    dto: ActualizarIdentidadBarberiaInput,
  ): Promise<BarberiaAdminDto> {
    const actual = await this.obtenerAdmin(barberiaId);
    const updates: Record<string, any> = {};

    if (dto.nombre !== undefined) updates.nombre = dto.nombre.trim();
    if (dto.logoUrl !== undefined) updates.logo_url = dto.logoUrl || null;
    if (dto.colorAcento !== undefined) updates.color_acento = dto.colorAcento;
    if (dto.emailContacto !== undefined) updates.email_contacto = dto.emailContacto || null;
    if (dto.telefono !== undefined) updates.telefono = dto.telefono || null;
    if (dto.direccion !== undefined) updates.direccion = dto.direccion || null;

    const actualizada = await this.barberiasRepo.actualizarIdentidad(actual.id, updates);
    if (!actualizada) {
      throw new NotFoundException('Barbería no encontrada.');
    }
    return this.mapAdmin(actualizada);
  }

  async actualizarCredencialesCulqi(
    barberiaId: string | undefined,
    dto: ActualizarCredencialesCulqiInput,
  ): Promise<BarberiaAdminDto> {
    const actual = await this.obtenerAdmin(barberiaId);
    const updates: Record<string, any> = {};

    if (dto.culqiPublicKey !== undefined) {
      updates.culqi_public_key = dto.culqiPublicKey ? dto.culqiPublicKey.trim() : null;
    }
    if (dto.culqiSecretKey !== undefined) {
      updates.culqi_secret_key_enc = dto.culqiSecretKey
        ? encryptSecret(dto.culqiSecretKey.trim())
        : null;
    }
    if (dto.culqiWebhookSecret !== undefined) {
      updates.culqi_webhook_secret_enc = dto.culqiWebhookSecret
        ? encryptSecret(dto.culqiWebhookSecret.trim())
        : null;
    }
    if (dto.culqiWebhookUsername !== undefined) {
      updates.culqi_webhook_username = dto.culqiWebhookUsername
        ? dto.culqiWebhookUsername.trim()
        : null;
    }
    if (dto.culqiWebhookPassword !== undefined) {
      updates.culqi_webhook_password_enc = dto.culqiWebhookPassword
        ? encryptSecret(dto.culqiWebhookPassword.trim())
        : null;
    }

    const actualizada = await this.barberiasRepo.actualizarCredencialesCulqi(
      actual.id,
      updates,
    );
    if (!actualizada) {
      throw new NotFoundException('Barbería no encontrada.');
    }
    return this.mapAdmin(actualizada);
  }

  /**
   * Resuelve las credenciales Culqi descifradas de una barbería.
   * Si la barbería es 'sodix' y aún no tiene llaves guardadas en BD, usa fallback de .env.
   */
  async obtenerCredencialesCulqi(
    barberiaId?: string,
  ): Promise<CredencialesCulqiResueltas> {
    const barberia = barberiaId
      ? await this.barberiasRepo.buscarPorId(barberiaId)
      : await this.barberiasRepo.buscarSodixDefault();

    const esSodix = !barberia || barberia.slug === 'sodix';

    return {
      publicKey:
        barberia?.culqi_public_key ||
        (esSodix ? process.env.CULQI_PUBLIC_KEY || null : null),
      secretKey: barberia?.culqi_secret_key_enc
        ? decryptSecret(barberia.culqi_secret_key_enc)
        : esSodix
          ? process.env.CULQI_SECRET_KEY || null
          : null,
      webhookSecret: barberia?.culqi_webhook_secret_enc
        ? decryptSecret(barberia.culqi_webhook_secret_enc)
        : esSodix
          ? process.env.CULQI_WEBHOOK_SECRET || null
          : null,
      webhookUsername:
        barberia?.culqi_webhook_username ||
        (esSodix ? process.env.CULQI_WEBHOOK_USERNAME || null : null),
      webhookPassword: barberia?.culqi_webhook_password_enc
        ? decryptSecret(barberia.culqi_webhook_password_enc)
        : esSodix
          ? process.env.CULQI_WEBHOOK_PASSWORD || null
          : null,
    };
  }

  async listarSuperAdmin(): Promise<BarberiaSuperAdminItemDto[]> {
    const filas = await this.barberiasRepo.listarTodasConStats();
    return filas.map((f) => ({
      ...this.mapAdmin(f),
      totalUsuarios: f.totalUsuarios,
      totalBarberos: f.totalBarberos,
      totalReservas: f.totalReservas,
    }));
  }

  async crearSuperAdmin(
    dto: CrearBarberiaSuperAdminInput,
  ): Promise<BarberiaAdminDto> {
    const existente = await this.barberiasRepo.buscarPorSlug(dto.slug);
    if (existente) {
      throw new ConflictException({
        error: {
          code: 'SLUG_ALREADY_EXISTS',
          message: `Ya existe una barbería con el identificador '${dto.slug}'.`,
        },
      });
    }

    const adminPasswordHash = await this.passwordService.hashPassword(dto.adminPassword);

    const creada = await this.barberiasRepo.crearConAdminYConfig({
      nombre: dto.nombre.trim(),
      slug: dto.slug.toLowerCase(),
      emailContacto: dto.emailContacto || null,
      telefono: dto.telefono || null,
      direccion: dto.direccion || null,
      colorAcento: dto.colorAcento || '#C8A252',
      adminNombre: dto.adminNombre.trim(),
      adminEmail: dto.adminEmail.toLowerCase(),
      adminTelefono: dto.adminTelefono.trim(),
      adminPasswordHash,
    });

    return this.mapAdmin(creada);
  }

  async actualizarEstadoSuperAdmin(
    id: string,
    activa: boolean,
  ): Promise<BarberiaAdminDto> {
    const actualizada = await this.barberiasRepo.actualizarEstado(id, activa);
    if (!actualizada) {
      throw new NotFoundException('Barbería no encontrada.');
    }
    return this.mapAdmin(actualizada);
  }
}
