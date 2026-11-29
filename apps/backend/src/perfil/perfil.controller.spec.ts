import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PerfilController } from './perfil.controller';
import { PerfilService } from './perfil.service';

describe('PerfilController Unit Tests', () => {
  let controller: PerfilController;
  let perfilServiceMock: any;

  beforeEach(() => {
    perfilServiceMock = {
      obtenerPerfil: vi.fn(),
      actualizarPerfil: vi.fn(),
    };
    controller = new PerfilController(perfilServiceMock as PerfilService);
  });

  it('should call perfilService.obtenerPerfil with current user id', async () => {
    const mockProfile = {
      id: 'usr-123',
      nombre: 'Juan',
      email: 'juan@test.com',
      telefono: null,
      rol: 'CLIENTE',
    };
    perfilServiceMock.obtenerPerfil.mockResolvedValue(mockProfile);

    const result = await controller.obtenerPerfil('usr-123');

    expect(perfilServiceMock.obtenerPerfil).toHaveBeenCalledWith('usr-123');
    expect(result).toEqual(mockProfile);
  });

  it('should call perfilService.actualizarPerfil with current user id and dto', async () => {
    const dto = { nombre: 'Juan Actualizado' };
    perfilServiceMock.actualizarPerfil.mockResolvedValue({ id: 'usr-123', ...dto });

    const result = await controller.actualizarPerfil('usr-123', dto);

    expect(perfilServiceMock.actualizarPerfil).toHaveBeenCalledWith('usr-123', dto);
    expect(result.nombre).toBe('Juan Actualizado');
  });
});
