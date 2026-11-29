import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PeluqueroService } from './peluquero.service';
import { PeluqueroRepository } from './peluquero.repository';
import { PasswordService } from '../auth/password.service';

describe('PeluqueroService Unit Tests (T-030, T-059)', () => {
  let service: PeluqueroService;
  let repositoryMock: any;
  let passwordServiceMock: any;

  beforeEach(() => {
    repositoryMock = {
      obtenerPeluquerosActivos: vi.fn(),
      obtenerTodosLosPeluqueros: vi.fn(),
      crearPeluquero: vi.fn(),
    };
    passwordServiceMock = {
      hashPassword: vi.fn().mockResolvedValue('hashed-password-123'),
      verifyPassword: vi.fn(),
    };
    service = new PeluqueroService(
      repositoryMock as PeluqueroRepository,
      passwordServiceMock as PasswordService,
    );
  });

  it('1. should call repository.obtenerPeluquerosActivos and return active barbers', async () => {
    const mockPeluqueros = [
      {
        id: 'usr-1',
        nombre: 'Carlos Barber',
        especialidad: 'Cortes clásicos',
        bio: 'Experto',
        foto_url: null,
      },
    ];
    repositoryMock.obtenerPeluquerosActivos.mockResolvedValue(mockPeluqueros);

    const result = await service.obtenerPeluquerosActivos();

    expect(repositoryMock.obtenerPeluquerosActivos).toHaveBeenCalled();
    expect(result).toEqual(mockPeluqueros);
  });

  it('2. should call repository.obtenerTodosLosPeluqueros and return all barbers (T-059)', async () => {
    const mockTodos = [
      {
        id: 'usr-1',
        nombre: 'Carlos Barber',
        email: 'carlos@sodix.pe',
        activo: true,
      },
      {
        id: 'usr-2',
        nombre: 'Diego Barber',
        email: 'diego@sodix.pe',
        activo: false,
      },
    ];
    repositoryMock.obtenerTodosLosPeluqueros.mockResolvedValue(mockTodos);

    const result = await service.obtenerTodosLosPeluqueros();

    expect(repositoryMock.obtenerTodosLosPeluqueros).toHaveBeenCalled();
    expect(result).toEqual(mockTodos);
  });

  it('3. should hash password and create barber via repository (T-059)', async () => {
    const dto = {
      nombre: 'Marco Polo',
      email: 'marco@sodix.pe',
      password: 'TemporaryPassword123!',
      telefono: '+51987654321',
      especialidad: 'Diseños tribales',
      bio: 'Barbero creativo',
      fotoUrl: 'https://images.unsplash.com/photo-barber.jpg',
      activo: true,
    };

    const mockCreado = {
      id: 'usr-new-uuid',
      ...dto,
      passwordHash: undefined,
    };
    repositoryMock.crearPeluquero.mockResolvedValue(mockCreado);

    const result = await service.crearPeluquero(dto);

    expect(passwordServiceMock.hashPassword).toHaveBeenCalledWith('TemporaryPassword123!');
    expect(repositoryMock.crearPeluquero).toHaveBeenCalledWith({
      nombre: 'Marco Polo',
      email: 'marco@sodix.pe',
      telefono: '+51987654321',
      passwordHash: 'hashed-password-123',
      especialidad: 'Diseños tribales',
      bio: 'Barbero creativo',
      fotoUrl: 'https://images.unsplash.com/photo-barber.jpg',
      activo: true,
    });
    expect(result).toEqual(mockCreado);
  });

  it('4. should throw ConflictException when email already exists (23505)', async () => {
    const dto = {
      nombre: 'Marco Polo',
      email: 'duplicado@sodix.pe',
      password: 'TemporaryPassword123!',
    };

    const duplicateError: any = new Error('duplicate key');
    duplicateError.code = '23505';
    repositoryMock.crearPeluquero.mockRejectedValue(duplicateError);

    await expect(service.crearPeluquero(dto)).rejects.toThrow(ConflictException);
  });

  it('5. should call repository.obtenerPorId and return barber, or throw NotFoundException (T-060)', async () => {
    repositoryMock.obtenerPorId = vi.fn().mockResolvedValueOnce({
      id: 'usr-1',
      nombre: 'Carlos Barber',
    });

    const result = await service.obtenerPorId('usr-1');
    expect(result.nombre).toBe('Carlos Barber');

    repositoryMock.obtenerPorId.mockResolvedValueOnce(null);
    await expect(service.obtenerPorId('usr-invalid')).rejects.toThrow(NotFoundException);
  });

  it('6. should update barber fields and optionally hash new password (T-060)', async () => {
    repositoryMock.obtenerPorId = vi.fn().mockResolvedValue({
      id: 'usr-1',
      nombre: 'Carlos Barber',
    });
    repositoryMock.actualizarPeluquero = vi.fn().mockResolvedValue({
      id: 'usr-1',
      nombre: 'Carlos Barber Senior',
      especialidad: 'Barba Spá',
    });

    const result = await service.actualizarPeluquero('usr-1', {
      nombre: 'Carlos Barber Senior',
      password: 'NewStrongPassword123!',
      especialidad: 'Barba Spá',
    });

    expect(passwordServiceMock.hashPassword).toHaveBeenCalledWith('NewStrongPassword123!');
    expect(repositoryMock.actualizarPeluquero).toHaveBeenCalledWith(
      'usr-1',
      expect.objectContaining({
        nombre: 'Carlos Barber Senior',
        passwordHash: 'hashed-password-123',
        especialidad: 'Barba Spá',
      }),
    );
    expect(result.nombre).toBe('Carlos Barber Senior');
  });

  it('7. should deactivate barber via repository (T-060, RN-08)', async () => {
    repositoryMock.obtenerPorId = vi.fn().mockResolvedValue({
      id: 'usr-1',
      nombre: 'Carlos Barber',
      activo: true,
    });
    repositoryMock.desactivarPeluquero = vi.fn().mockResolvedValue({
      id: 'usr-1',
      nombre: 'Carlos Barber',
      activo: false,
    });

    const result = await service.desactivarPeluquero('usr-1');
    expect(repositoryMock.desactivarPeluquero).toHaveBeenCalledWith('usr-1');
    expect(result.activo).toBe(false);
  });

  it('8. should get weekly schedule blocks via repository (T-061, F-32)', async () => {
    repositoryMock.obtenerPorId = vi.fn().mockResolvedValue({
      id: 'usr-1',
      nombre: 'Carlos Barber',
    });
    const mockHorarios = [
      { id: 'h-1', dia_semana: 1, hora_inicio: '09:00', hora_fin: '13:00' },
      { id: 'h-2', dia_semana: 1, hora_inicio: '15:00', hora_fin: '19:00' },
    ];
    repositoryMock.obtenerHorariosLaborales = vi.fn().mockResolvedValue(mockHorarios);

    const result = await service.obtenerHorario('usr-1');
    expect(repositoryMock.obtenerHorariosLaborales).toHaveBeenCalledWith('usr-1');
    expect(result).toEqual(mockHorarios);
  });

  it('9. should replace weekly schedule blocks atomically via repository (T-061, F-32)', async () => {
    repositoryMock.obtenerPorId = vi.fn().mockResolvedValue({
      id: 'usr-1',
      nombre: 'Carlos Barber',
    });
    const nuevosBloques = [
      { dia_semana: 1, hora_inicio: '09:00', hora_fin: '13:00' },
      { dia_semana: 1, hora_inicio: '14:00', hora_fin: '18:00' },
      { dia_semana: 2, hora_inicio: '10:00', hora_fin: '19:00' },
    ];
    repositoryMock.reemplazarHorariosLaborales = vi.fn().mockResolvedValue(
      nuevosBloques.map((b, idx) => ({ id: `h-${idx}`, ...b })),
    );

    const result = await service.reemplazarHorario('usr-1', {
      bloques: nuevosBloques,
    });
    expect(repositoryMock.reemplazarHorariosLaborales).toHaveBeenCalledWith(
      'usr-1',
      nuevosBloques,
    );
    expect(result).toHaveLength(3);
  });
});

