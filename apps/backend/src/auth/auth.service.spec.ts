import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { UsuariosRepository } from './usuarios.repository';
import { CuentasExternasRepository } from './cuentas-externas.repository';
import { AUTH_COOKIE_NAME, CLEAR_COOKIE_OPTIONS, COOKIE_OPTIONS } from './constants';

describe('AuthService', () => {
  let authService: AuthService;
  let usuariosRepository: UsuariosRepository;
  let cuentasExternasRepository: CuentasExternasRepository;
  let passwordService: PasswordService;
  let tokenService: TokenService;
  let mockResponse: Response;
  let dbMock: any;

  beforeEach(() => {
    usuariosRepository = {
      crear: vi.fn(),
      buscarPorEmail: vi.fn(),
      buscarPorTelefono: vi.fn(),
      buscarPorId: vi.fn(),
      actualizarPerfil: vi.fn(),
    } as unknown as UsuariosRepository;

    cuentasExternasRepository = {
      buscarPorProveedorYIdExterno: vi.fn(),
      crear: vi.fn(),
    } as unknown as CuentasExternasRepository;

    passwordService = {
      hashPassword: vi.fn().mockResolvedValue('$argon2id$v=19$m=65536,p=4,t=3$mockhash'),
      verifyPassword: vi.fn(),
    } as unknown as PasswordService;

    tokenService = {
      signToken: vi.fn().mockResolvedValue('mocked-jwt-token'),
      verifyToken: vi.fn(),
    } as unknown as TokenService;

    mockResponse = {
      cookie: vi.fn(),
      clearCookie: vi.fn(),
    } as unknown as Response;

    dbMock = {
      transaction: vi.fn().mockReturnValue({
        execute: vi.fn((cb) => cb('mock-trx')),
      }),
    };

    authService = new AuthService(
      dbMock,
      usuariosRepository,
      cuentasExternasRepository,
      passwordService,
      tokenService,
    );
  });

  describe('registrar', () => {
    it('should register a new client user successfully with hashed password', async () => {
      const mockCreatedUser = {
        id: 'usr-123',
        nombre: 'Pedro Cliente',
        email: 'pedro@test.com',
        telefono: '+51999888777',
        password_hash: '$argon2id$v=19$m=65536,p=4,t=3$mockhash',
        rol: 'CLIENTE' as const,
        activo: true,
        created_at: new Date('2026-08-19T00:00:00Z'),
        updated_at: new Date('2026-08-19T00:00:00Z'),
      };

      vi.spyOn(usuariosRepository, 'crear').mockResolvedValue(mockCreatedUser as any);

      const result = await authService.registrar({
        nombre: 'Pedro Cliente',
        email: 'pedro@test.com',
        password: 'MyPassword123!',
        telefono: '+51999888777',
      });

      expect(passwordService.hashPassword).toHaveBeenCalledWith('MyPassword123!');
      expect(result.rol).toBe('CLIENTE');
      expect(result.id).toBe('usr-123');
    });
  });

  describe('login', () => {
    it('should log in successfully and set httpOnly cookie when credentials are valid', async () => {
      const mockDbUser = {
        id: 'usr-123',
        nombre: 'Pedro Cliente',
        email: 'pedro@test.com',
        telefono: '+51999888777',
        password_hash: '$argon2id$mock',
        rol: 'CLIENTE' as const,
        activo: true,
      };

      vi.spyOn(usuariosRepository, 'buscarPorEmail').mockResolvedValue(mockDbUser as any);
      vi.spyOn(passwordService, 'verifyPassword').mockResolvedValue(true);

      const result = await authService.login(
        { email: 'pedro@test.com', password: 'ValidPassword123' },
        mockResponse,
      );

      expect(tokenService.signToken).toHaveBeenCalledWith({
        sub: 'usr-123',
        email: 'pedro@test.com',
        rol: 'CLIENTE',
        nombre: 'Pedro Cliente',
      });

      expect(mockResponse.cookie).toHaveBeenCalledWith(
        AUTH_COOKIE_NAME,
        'mocked-jwt-token',
        COOKIE_OPTIONS,
      );

      expect(result).toEqual({
        id: 'usr-123',
        nombre: 'Pedro Cliente',
        email: 'pedro@test.com',
        telefono: '+51999888777',
        rol: 'CLIENTE',
      });
    });

    it('should throw UnauthorizedException with generic message when email is not found', async () => {
      vi.spyOn(usuariosRepository, 'buscarPorEmail').mockResolvedValue(undefined as any);

      await expect(
        authService.login(
          { email: 'nonexistent@test.com', password: 'Password123' },
          mockResponse,
        ),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException with generic message when password is wrong', async () => {
      const mockDbUser = {
        id: 'usr-123',
        email: 'pedro@test.com',
        password_hash: '$argon2id$mock',
        activo: true,
      };

      vi.spyOn(usuariosRepository, 'buscarPorEmail').mockResolvedValue(mockDbUser as any);
      vi.spyOn(passwordService, 'verifyPassword').mockResolvedValue(false);

      await expect(
        authService.login(
          { email: 'pedro@test.com', password: 'WrongPassword' },
          mockResponse,
        ),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('loginConGoogle', () => {
    it('should authenticate user if external account already exists', async () => {
      const mockUser = { id: 'usr-google', email: 'g@test.com', rol: 'CLIENTE', activo: true };
      vi.spyOn(cuentasExternasRepository, 'buscarPorProveedorYIdExterno').mockResolvedValue({
        id: 'ext-1',
        usuario_id: 'usr-google',
        proveedor: 'GOOGLE',
        id_externo: 'sub-123',
      } as any);

      vi.spyOn(usuariosRepository, 'buscarPorId').mockResolvedValue(mockUser as any);

      const result = await authService.loginConGoogle({
        googleId: 'sub-123',
        email: 'g@test.com',
        emailVerified: true,
        nombre: 'Google User',
      });

      expect(result.token).toBe('mocked-jwt-token');
      expect(result.usuario).toEqual(mockUser);
    });

    it('should throw UnauthorizedException if email is not verified when linking existing email (RN-18)', async () => {
      vi.spyOn(cuentasExternasRepository, 'buscarPorProveedorYIdExterno').mockResolvedValue(undefined);
      vi.spyOn(usuariosRepository, 'buscarPorEmail').mockResolvedValue({ id: 'usr-1', activo: true } as any);

      await expect(
        authService.loginConGoogle({
          googleId: 'sub-123',
          email: 'g@test.com',
          emailVerified: false,
          nombre: 'Google User',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should create new user with rol=CLIENTE, password_hash=null, y vincular cuenta atómicamente', async () => {
      vi.spyOn(cuentasExternasRepository, 'buscarPorProveedorYIdExterno').mockResolvedValue(undefined);
      vi.spyOn(usuariosRepository, 'buscarPorEmail').mockResolvedValue(undefined);

      const mockNewUser = { id: 'new-usr-1', email: 'new@google.com', rol: 'CLIENTE', activo: true };
      vi.spyOn(usuariosRepository, 'crear').mockResolvedValue(mockNewUser as any);
      vi.spyOn(cuentasExternasRepository, 'crear').mockResolvedValue({} as any);

      const result = await authService.loginConGoogle({
        googleId: 'sub-999',
        email: 'new@google.com',
        emailVerified: true,
        nombre: 'Nuevo Google User',
      });

      expect(usuariosRepository.crear).toHaveBeenCalledWith(
        {
          nombre: 'Nuevo Google User',
          email: 'new@google.com',
          telefono: null,
          password_hash: null,
          rol: 'CLIENTE',
        },
        'mock-trx',
      );
      expect(result.token).toBe('mocked-jwt-token');
    });
  });

  describe('logout', () => {
    it('should clear authentication cookie with CLEAR_COOKIE_OPTIONS', async () => {
      const result = await authService.logout(mockResponse);

      expect(mockResponse.clearCookie).toHaveBeenCalledWith(
        AUTH_COOKIE_NAME,
        CLEAR_COOKIE_OPTIONS,
      );
      expect(result).toEqual({ message: 'Sesión cerrada correctamente.' });
    });
  });

  describe('ingresarComoInvitado', () => {
    it('creates a guest client without password when email is omitted and sets auth cookie', async () => {
      vi.spyOn(usuariosRepository, 'buscarPorTelefono').mockResolvedValue(undefined);
      vi.spyOn(usuariosRepository, 'crear').mockResolvedValue({
        id: 'guest-1',
        nombre: 'Invitado Prueba',
        email: 'invitado.987654321.abc123@invitado.sodix.local',
        telefono: '987654321',
        rol: 'CLIENTE',
        activo: true,
        created_at: new Date(),
        updated_at: new Date(),
      } as any);

      const res = await authService.ingresarComoInvitado(
        { nombre: 'Invitado Prueba', telefono: '987654321', email: '' },
        mockResponse,
      );

      expect(usuariosRepository.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Invitado Prueba',
          telefono: '987654321',
          password_hash: null,
          rol: 'CLIENTE',
        }),
      );
      expect(mockResponse.cookie).toHaveBeenCalledWith(
        AUTH_COOKIE_NAME,
        'mocked-jwt-token',
        COOKIE_OPTIONS,
      );
      expect(res.id).toBe('guest-1');
    });

    it('throws ConflictException if email belongs to an existing registered user', async () => {
      vi.spyOn(usuariosRepository, 'buscarPorEmail').mockResolvedValue({
        id: 'usr-existing',
        email: 'cliente@real.com',
        password_hash: '$argon2id$hash',
        rol: 'CLIENTE',
      } as any);

      await expect(
        authService.ingresarComoInvitado(
          { nombre: 'Otro', telefono: '999111222', email: 'cliente@real.com' },
          mockResponse,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });
});
