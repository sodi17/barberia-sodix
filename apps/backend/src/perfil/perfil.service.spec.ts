import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConflictException, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { PerfilService } from './perfil.service';

describe('PerfilService Unit Tests', () => {
  let service: PerfilService;
  let usuariosRepositoryMock: any;
  let passwordServiceMock: any;

  const mockUser = {
    id: 'usr-123',
    nombre: 'Juan Pérez',
    email: 'juan@test.com',
    telefono: '+51987654321',
    password_hash: 'hashed_password_123',
    rol: 'CLIENTE' as const,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    usuariosRepositoryMock = {
      buscarPorId: vi.fn(),
      actualizarPerfil: vi.fn(),
    };

    passwordServiceMock = {
      verifyPassword: vi.fn(),
      hashPassword: vi.fn(),
    };

    service = new PerfilService(usuariosRepositoryMock, passwordServiceMock);
  });

  describe('obtenerPerfil', () => {
    it('should return user profile omitting password_hash', async () => {
      usuariosRepositoryMock.buscarPorId.mockResolvedValue(mockUser);

      const result = await service.obtenerPerfil('usr-123');

      expect(result).toEqual({
        id: 'usr-123',
        nombre: 'Juan Pérez',
        email: 'juan@test.com',
        telefono: '+51987654321',
        rol: 'CLIENTE',
        createdAt: mockUser.created_at,
        updatedAt: mockUser.updated_at,
      });
      expect(result).not.toHaveProperty('password_hash');
    });

    it('should throw NotFoundException if user does not exist', async () => {
      usuariosRepositoryMock.buscarPorId.mockResolvedValue(null);

      await expect(service.obtenerPerfil('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('actualizarPerfil', () => {
    it('should update profile successfully when modifying name or phone', async () => {
      usuariosRepositoryMock.buscarPorId.mockResolvedValue(mockUser);
      usuariosRepositoryMock.actualizarPerfil.mockResolvedValue({
        ...mockUser,
        nombre: 'Juan Carlos Pérez',
        telefono: '+51999888777',
      });

      const result = await service.actualizarPerfil('usr-123', {
        nombre: 'Juan Carlos Pérez',
        telefono: '+51999888777',
      });

      expect(result.nombre).toBe('Juan Carlos Pérez');
      expect(result.telefono).toBe('+51999888777');
    });

    it('should reject password update if currentPassword is invalid', async () => {
      usuariosRepositoryMock.buscarPorId.mockResolvedValue(mockUser);
      passwordServiceMock.verifyPassword.mockResolvedValue(false);

      await expect(
        service.actualizarPerfil('usr-123', {
          currentPassword: 'WrongPassword123!',
          newPassword: 'NewPassword123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should update password when currentPassword is valid', async () => {
      usuariosRepositoryMock.buscarPorId.mockResolvedValue(mockUser);
      passwordServiceMock.verifyPassword.mockResolvedValue(true);
      passwordServiceMock.hashPassword.mockResolvedValue('new_hashed_password');
      usuariosRepositoryMock.actualizarPerfil.mockResolvedValue(mockUser);

      await service.actualizarPerfil('usr-123', {
        currentPassword: 'CorrectPassword123!',
        newPassword: 'NewPassword123!',
      });

      expect(passwordServiceMock.hashPassword).toHaveBeenCalledWith(
        'NewPassword123!',
      );
      expect(usuariosRepositoryMock.actualizarPerfil).toHaveBeenCalledWith(
        'usr-123',
        expect.objectContaining({
          password_hash: 'new_hashed_password',
        }),
      );
    });

    it('should throw ConflictException 409 when email already exists (usuarios_email_key)', async () => {
      usuariosRepositoryMock.buscarPorId.mockResolvedValue(mockUser);
      usuariosRepositoryMock.actualizarPerfil.mockRejectedValue({
        code: '23505',
        constraint: 'usuarios_email_key',
      });

      await expect(
        service.actualizarPerfil('usr-123', {
          email: 'duplicate@test.com',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException 409 when phone already exists (usuarios_telefono_key)', async () => {
      usuariosRepositoryMock.buscarPorId.mockResolvedValue(mockUser);
      usuariosRepositoryMock.actualizarPerfil.mockRejectedValue({
        code: '23505',
        constraint: 'usuarios_telefono_key',
      });

      await expect(
        service.actualizarPerfil('usr-123', {
          telefono: '+51900000000',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
