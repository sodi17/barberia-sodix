import {
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Selectable } from 'kysely';
import type {
  ActualizarCredencialesCulqiInput,
  ActualizarCredencialesSmtpInput,
  ActualizarIdentidadBarberiaInput,
  BarberiaAdminDto,
  BarberiaPublicaDto,
  BarberiaSuperAdminItemDto,
  CrearBarberiaSuperAdminInput,
} from '@barberia-sodix/shared';
import type { BarberiasTable } from '../database/schema';
import type {
  BrevoOverrideConfig,
  SmtpOverrideConfig,
} from '../email/email.interface';
import { EmailService } from '../email/email.service';
import { resolverPlantillaEmail } from '../email/templates/template-registry';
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
    @Optional()
    private readonly emailService?: EmailService,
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
      smtpHost:
        b.smtp_host || (b.slug === 'sodix' ? process.env.SMTP_HOST || null : null),
      smtpPort:
        b.smtp_port ??
        (b.slug === 'sodix' && process.env.SMTP_PORT
          ? Number(process.env.SMTP_PORT)
          : null),
      smtpSecure:
        b.smtp_secure ??
        (b.slug === 'sodix' ? process.env.SMTP_SECURE === 'true' : null),
      smtpUser:
        b.smtp_user || (b.slug === 'sodix' ? process.env.SMTP_USER || null : null),
      tieneSmtpPass: Boolean(
        b.smtp_pass_enc || (b.slug === 'sodix' && process.env.SMTP_PASS),
      ),
      tieneBrevoApiKey: Boolean(
        b.brevo_api_key_enc || (b.slug === 'sodix' && process.env.BREVO_API_KEY),
      ),
      emailFrom:
        b.email_from || (b.slug === 'sodix' ? process.env.EMAIL_FROM || null : null),
      plantillaEmail: b.plantilla_email || 'default',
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

  async actualizarCredencialesSmtp(
    barberiaId: string | undefined,
    dto: ActualizarCredencialesSmtpInput,
  ): Promise<BarberiaAdminDto> {
    const actual = await this.obtenerAdmin(barberiaId);
    const updates: Record<string, any> = {};

    if (dto.smtpHost !== undefined) updates.smtp_host = dto.smtpHost ? dto.smtpHost.trim() : null;
    if (dto.smtpPort !== undefined) updates.smtp_port = dto.smtpPort ?? null;
    if (dto.smtpSecure !== undefined) updates.smtp_secure = dto.smtpSecure ?? null;
    if (dto.smtpUser !== undefined) updates.smtp_user = dto.smtpUser ? dto.smtpUser.trim() : null;
    if (dto.smtpPass !== undefined) {
      updates.smtp_pass_enc = dto.smtpPass ? encryptSecret(dto.smtpPass.trim()) : null;
    }
    if (dto.brevoApiKey !== undefined) {
      updates.brevo_api_key_enc = dto.brevoApiKey
        ? encryptSecret(dto.brevoApiKey.trim())
        : null;
    }
    if (dto.emailFrom !== undefined) updates.email_from = dto.emailFrom ? dto.emailFrom.trim() : null;
    if (dto.plantillaEmail !== undefined) updates.plantilla_email = dto.plantillaEmail.trim() || 'default';

    const actualizada = await this.barberiasRepo.actualizarCredencialesSmtp(actual.id, updates);
    if (!actualizada) {
      throw new NotFoundException('Barbería no encontrada.');
    }
    return this.mapAdmin(actualizada);
  }

  /**
   * Resuelve la configuración SMTP y plantilla de correo/boleta propia de la barbería.
   */
  async obtenerConfigEmail(barberiaId?: string): Promise<{
    slug?: string;
    fromName: string;
    replyTo?: string;
    plantillaEmail: string;
    smtpOverride?: SmtpOverrideConfig;
    brevoOverride?: BrevoOverrideConfig;
  }> {
    const barberia = barberiaId
      ? await this.barberiasRepo.buscarPorId(barberiaId)
      : await this.barberiasRepo.buscarSodixDefault();

    const slug = barberia?.slug || 'sodix';
    const fromName = barberia?.nombre || 'Barbería Sodix';
    const replyTo = barberia?.email_contacto || undefined;
    const plantillaEmail = barberia?.plantilla_email || 'default';

    let smtpOverride: SmtpOverrideConfig | undefined;
    if (barberia?.smtp_host && barberia?.smtp_user && barberia?.smtp_pass_enc) {
      smtpOverride = {
        host: barberia.smtp_host,
        port: barberia.smtp_port || 465,
        secure: barberia.smtp_secure ?? (barberia.smtp_port || 465) === 465,
        user: barberia.smtp_user,
        pass: decryptSecret(barberia.smtp_pass_enc),
        from: barberia.email_from || `"${fromName}" <${barberia.smtp_user}>`,
      };
    }

    let brevoOverride: BrevoOverrideConfig | undefined;
    if (barberia?.brevo_api_key_enc) {
      brevoOverride = {
        apiKey: decryptSecret(barberia.brevo_api_key_enc),
        senderEmail:
          barberia.email_from ||
          barberia.smtp_user ||
          barberia.email_contacto ||
          process.env.BREVO_SENDER_EMAIL ||
          process.env.SMTP_USER ||
          undefined,
        senderName: fromName,
      };
    }

    return {
      slug,
      fromName,
      replyTo,
      plantillaEmail,
      smtpOverride,
      brevoOverride,
    };
  }

  /**
   * Valida las llaves de Culqi de la barbería haciendo una consulta de solo lectura (sin cobrar).
   */
  async validarCredencialesCulqi(barberiaId?: string): Promise<{
    valido: boolean;
    modo: 'PRUEBAS' | 'PRODUCCION' | null;
    mensaje: string;
  }> {
    const creds = await this.obtenerCredencialesCulqi(barberiaId);

    if (!creds.publicKey || !creds.secretKey) {
      return {
        valido: false,
        modo: null,
        mensaje: 'Falta configurar la Public Key y/o Secret Key de Culqi.',
      };
    }

    const pubEsLive = creds.publicKey.startsWith('pk_live_');
    const pubEsTest = creds.publicKey.startsWith('pk_test_');
    const secEsLive = creds.secretKey.startsWith('sk_live_');
    const secEsTest = creds.secretKey.startsWith('sk_test_');

    if (!pubEsLive && !pubEsTest) {
      return {
        valido: false,
        modo: null,
        mensaje: 'La Public Key no tiene un formato válido (debe iniciar con pk_test_ o pk_live_).',
      };
    }

    if (!secEsLive && !secEsTest) {
      return {
        valido: false,
        modo: null,
        mensaje: 'La Secret Key no tiene un formato válido (debe iniciar con sk_test_ o sk_live_).',
      };
    }

    if ((pubEsLive && !secEsLive) || (pubEsTest && !secEsTest)) {
      return {
        valido: false,
        modo: null,
        mensaje: 'Mezclaste llaves de prueba y producción. Ambas deben ser test o ambas live.',
      };
    }

    const modo = secEsLive ? 'PRODUCCION' : 'PRUEBAS';

    try {
      const response = await fetch('https://api.culqi.com/v2/charges?limit=1', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${creds.secretKey}`,
        },
      });

      if (response.ok) {
        return {
          valido: true,
          modo,
          mensaje: `Conexión exitosa con Culqi en modo ${modo}. Tus llaves funcionan correctamente (no se realizó ningún cobro).`,
        };
      }

      if (response.status === 401 || response.status === 403) {
        return {
          valido: false,
          modo,
          mensaje: 'Culqi rechazó la Secret Key (inválida o revocada). Verifica tus llaves en el panel de Culqi.',
        };
      }

      return {
        valido: false,
        modo,
        mensaje: `Culqi respondió con estado HTTP ${response.status} al validar las llaves.`,
      };
    } catch (err: any) {
      return {
        valido: false,
        modo,
        mensaje: `No se pudo conectar con Culqi: ${err?.message || 'Error de red'}.`,
      };
    }
  }

  /**
   * Envía una boleta/venta de prueba usando el correo SMTP y plantilla de la barbería (no afecta caja ni reservas).
   */
  async enviarVentaPruebaEmail(
    barberiaId: string | undefined,
    emailDestinoInput?: string,
    adminEmailFallback?: string,
  ): Promise<{
    ok: boolean;
    destino: string | null;
    plantilla: string;
    mensaje: string;
  }> {
    if (!this.emailService) {
      return {
        ok: false,
        destino: null,
        plantilla: 'default',
        mensaje: 'El servicio de correo no está disponible.',
      };
    }

    const emailConfig = await this.obtenerConfigEmail(barberiaId);
    const destino =
      emailDestinoInput?.trim() ||
      emailConfig.replyTo ||
      emailConfig.brevoOverride?.senderEmail?.match(/<([^>]+)>/)?.[1] ||
      emailConfig.brevoOverride?.senderEmail ||
      emailConfig.smtpOverride?.user ||
      adminEmailFallback ||
      process.env.BREVO_SENDER_EMAIL ||
      process.env.SMTP_USER ||
      '';

    if (!destino) {
      return {
        ok: false,
        destino: null,
        plantilla: emailConfig.plantillaEmail,
        mensaje: 'Ingresa un correo de destino para enviar la boleta de prueba.',
      };
    }

    const ahora = new Date();
    const enMediaHora = new Date(ahora.getTime() + 30 * 60 * 1000);
    const plantilla = resolverPlantillaEmail(emailConfig.plantillaEmail);
    const emailGenerado = plantilla.confirmacion({
      clienteNombre: 'Cliente de Prueba',
      clienteEmail: destino,
      reservaId: '00000000-0000-0000-0000-000000000001',
      servicioNombre: `Servicio de Prueba (${emailConfig.fromName})`,
      servicioDuracionMinutos: 30,
      peluqueroNombre: 'Barbero Demo',
      fechaHoraInicio: ahora,
      fechaHoraFin: enMediaHora,
      precioTotal: 35,
      montoAbonado: 35,
      saldoPendiente: 0,
      medioPago: 'TARJETA',
      limiteCancelacionHoras: 2,
      frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
      barberiaNombre: emailConfig.fromName,
      barberiaSlug: emailConfig.slug,
    });

    const resultado = await this.emailService.enviar(
      destino,
      `[PRUEBA] ${emailGenerado.asunto}`,
      `ESTA ES UNA VENTA DE PRUEBA (NO SE REALIZÓ NINGÚN COBRO NI RESERVA REAL).\n\n${emailGenerado.contenido}`,
      `<div style="background:#fef3c7;color:#92400e;padding:10px 14px;border-radius:8px;margin-bottom:16px;font-family:Arial,sans-serif;font-size:13px;"><strong>VENTA DE PRUEBA:</strong> Este correo solo sirve para validar tu SMTP y el formato de boleta (<strong>${emailConfig.plantillaEmail}</strong>). No registra ningún cobro ni cita real.</div>${emailGenerado.contenidoHtml}`,
      {
        fromName: emailConfig.fromName,
        replyTo: emailConfig.replyTo,
        smtpOverride: emailConfig.smtpOverride,
        brevoOverride: emailConfig.brevoOverride,
      },
    );

    if (resultado.success) {
      return {
        ok: true,
        destino,
        plantilla: emailConfig.plantillaEmail,
        mensaje: `Boleta de prueba enviada a ${destino} usando la plantilla "${emailConfig.plantillaEmail}".`,
      };
    }

    return {
      ok: false,
      destino,
      plantilla: emailConfig.plantillaEmail,
      mensaje: `Error al enviar el correo de prueba: ${resultado.error || 'Verifica tu configuración SMTP'}.`,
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
