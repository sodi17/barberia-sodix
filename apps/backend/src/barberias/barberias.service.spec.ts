import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { BarberiasService } from './barberias.service';
import type { BarberiasRepository } from './barberias.repository';
import type { PasswordService } from '../auth/password.service';
import { encryptSecret } from '../common/crypto.util';

describe('BarberiasService (SaaS Multi-tenant)', () => {
  let service: BarberiasService;
  let repoMock: Record<string, ReturnType<typeof vi.fn>>;
  let passwordMock: { hashPassword: ReturnType<typeof vi.fn> };

  const barberiaEjemplo = {
    id: 'barb-1',
    slug: 'barberia-reyes',
    nombre: 'Barbería Reyes',
    logo_url: null,
    color_acento: '#C8A252',
    telefono: '987654321',
    direccion: 'Av. Central 123',
    email_contacto: 'contacto@reyes.com',
    culqi_public_key: 'pk_live_reyes',
    culqi_secret_key_enc: encryptSecret('sk_live_reyes_secret'),
    culqi_webhook_secret_enc: encryptSecret('whsec_reyes'),
    culqi_webhook_username: 'reyes_wh',
    culqi_webhook_password_enc: null,
    dominio_custom: null,
    activa: true,
    created_at: new Date('2026-12-27T00:00:00Z'),
    updated_at: new Date('2026-12-27T00:00:00Z'),
  };

  beforeEach(() => {
    repoMock = {
      buscarPorSlug: vi.fn(),
      buscarPorId: vi.fn(),
      buscarSodixDefault: vi.fn(),
      actualizarIdentidad: vi.fn(),
      actualizarCredencialesCulqi: vi.fn(),
      actualizarEstado: vi.fn(),
      listarTodasConStats: vi.fn(),
      crearConAdminYConfig: vi.fn(),
    };
    passwordMock = {
      hashPassword: vi.fn().mockResolvedValue('$argon2id$hashed'),
    };
    service = new BarberiasService(
      repoMock as unknown as BarberiasRepository,
      passwordMock as unknown as PasswordService,
    );
  });

  it('retorna datos públicos sin exponer llaves secretas', async () => {
    repoMock.buscarPorSlug.mockResolvedValue(barberiaEjemplo);

    const res = await service.obtenerPublicaPorSlug('barberia-reyes');

    expect(res.nombre).toBe('Barbería Reyes');
    expect(res.culqiPublicKey).toBe('pk_live_reyes');
    expect((res as any).culqi_secret_key_enc).toBeUndefined();
    expect((res as any).culqiSecretKey).toBeUndefined();
  });

  it('lanza NotFoundException si la barbería está inactiva o no existe', async () => {
    repoMock.buscarPorSlug.mockResolvedValue({ ...barberiaEjemplo, activa: false });
    await expect(service.obtenerPublicaPorSlug('barberia-reyes')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('descifra correctamente las credenciales Culqi propias de la barbería', async () => {
    repoMock.buscarPorId.mockResolvedValue(barberiaEjemplo);

    const creds = await service.obtenerCredencialesCulqi('barb-1');
    expect(creds.publicKey).toBe('pk_live_reyes');
    expect(creds.secretKey).toBe('sk_live_reyes_secret');
    expect(creds.webhookSecret).toBe('whsec_reyes');
    expect(creds.webhookUsername).toBe('reyes_wh');
  });

  it('impide crear dos barberías con el mismo slug', async () => {
    repoMock.buscarPorSlug.mockResolvedValue(barberiaEjemplo);

    await expect(
      service.crearSuperAdmin({
        nombre: 'Otra',
        slug: 'barberia-reyes',
        colorAcento: '#C8A252',
        adminNombre: 'Admin',
        adminEmail: 'a@b.com',
        adminTelefono: '999888777',
        adminPassword: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('crea barbería nueva con contraseña hasheada para su admin', async () => {
    repoMock.buscarPorSlug.mockResolvedValue(undefined);
    repoMock.crearConAdminYConfig.mockResolvedValue(barberiaEjemplo);

    const res = await service.crearSuperAdmin({
      nombre: 'Barbería Reyes',
      slug: 'barberia-reyes',
      colorAcento: '#C8A252',
      adminNombre: 'Juan Reyes',
      adminEmail: 'juan@reyes.com',
      adminTelefono: '987654321',
      adminPassword: 'Password123!',
    });

    expect(passwordMock.hashPassword).toHaveBeenCalledWith('Password123!');
    expect(res.slug).toBe('barberia-reyes');
    expect(res.tieneCulqiSecretKey).toBe(true);
  });

  it('detecta cuando se mezclan llaves test y live de Culqi sin llamar a la API', async () => {
    repoMock.buscarPorId.mockResolvedValue({
      ...barberiaEjemplo,
      culqi_public_key: 'pk_test_123',
      culqi_secret_key_enc: encryptSecret('sk_live_456'),
    });

    const res = await service.validarCredencialesCulqi('barb-1');
    expect(res.valido).toBe(false);
    expect(res.mensaje).toContain('Mezclaste');
  });

  it('valida llaves de Culqi correctamente cuando Culqi responde 200 OK', async () => {
    repoMock.buscarPorId.mockResolvedValue(barberiaEjemplo);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));

    const res = await service.validarCredencialesCulqi('barb-1');
    expect(res.valido).toBe(true);
    expect(res.modo).toBe('PRODUCCION');
  });

  it('envía una venta de prueba por correo sin tocar reservas ni pagos', async () => {
    const emailMock = {
      enviar: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-1' }),
    };
    const svcConEmail = new BarberiasService(
      repoMock as unknown as BarberiasRepository,
      passwordMock as unknown as PasswordService,
      emailMock as any,
    );
    repoMock.buscarPorId.mockResolvedValue({
      ...barberiaEjemplo,
      plantilla_email: 'compacto',
    });

    const res = await svcConEmail.enviarVentaPruebaEmail('barb-1', 'dueno@reyes.com');
    expect(res.ok).toBe(true);
    expect(res.plantilla).toBe('compacto');
    expect(emailMock.enviar).toHaveBeenCalledWith(
      'dueno@reyes.com',
      expect.stringContaining('[PRUEBA]'),
      expect.stringContaining('VENTA DE PRUEBA'),
      expect.stringContaining('tu boleta resumen:'),
      expect.objectContaining({ fromName: 'Barbería Reyes' }),
    );
  });
});
