import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { AdminClientesService } from './admin-clientes.service';
import type { AdminClientesRepository, FilaClienteAdmin } from './admin-clientes.repository';

describe('AdminClientesService (T-069 / F-38)', () => {
  let service: AdminClientesService;
  let mockRepo: Partial<AdminClientesRepository>;

  const mockClientes: FilaClienteAdmin[] = [
    {
      id: 'cli-1111-2222-3333-4444',
      nombre: 'Carlos Cliente',
      email: 'carlos@cliente.pe',
      telefono: '987654321',
      rol: 'CLIENTE',
      activo: true,
      createdAt: new Date('2026-08-01T10:00:00Z'),
      totalReservas: 5,
    },
    {
      id: 'cli-2222-3333-4444-5555',
      nombre: 'Maria Inactiva',
      email: 'maria@inactiva.pe',
      telefono: null,
      rol: 'CLIENTE',
      activo: false,
      createdAt: new Date('2026-08-05T12:00:00Z'),
      totalReservas: 1,
    },
  ];

  beforeEach(() => {
    mockRepo = {
      listarClientes: vi.fn().mockResolvedValue(mockClientes),
      contarClientes: vi.fn().mockResolvedValue(2),
      obtenerResumenGlobal: vi.fn().mockResolvedValue({ total: 2, activos: 1, inactivos: 1 }),
      buscarClientePorId: vi.fn().mockImplementation(async (id: string) => {
        return mockClientes.find((c) => c.id === id) || null;
      }),
      cambiarEstadoActivo: vi.fn().mockImplementation(async (id: string, activo: boolean) => {
        const c = mockClientes.find((item) => item.id === id);
        if (!c) return null;
        return { ...c, activo };
      }),
    };

    service = new AdminClientesService(mockRepo as AdminClientesRepository);
  });

  it('obtenerClientes() retorna listado completo con paginación y resumen', async () => {
    const result = await service.obtenerClientes({
      estado: 'TODOS',
      pagina: 1,
      limite: 20,
    });

    expect(mockRepo.listarClientes).toHaveBeenCalledWith({
      busqueda: '',
      estado: 'TODOS',
      orden: 'DESC',
      limite: 20,
      offset: 0,
    });
    expect(result.clientes).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.resumen).toEqual({ total: 2, activos: 1, inactivos: 1 });
    expect(result.clientes[0].nombre).toBe('Carlos Cliente');
    expect(result.clientes[0].totalReservas).toBe(5);
  });

  it('obtenerPorId() retorna cliente si existe y es CLIENTE', async () => {
    const result = await service.obtenerPorId('cli-1111-2222-3333-4444');
    expect(result.id).toBe('cli-1111-2222-3333-4444');
    expect(result.activo).toBe(true);
  });

  it('obtenerPorId() lanza NotFoundException si no existe', async () => {
    await expect(service.obtenerPorId('no-existe-id')).rejects.toThrow(NotFoundException);
  });

  it('desactivarCliente() cambia activo a false (baja lógica)', async () => {
    const result = await service.desactivarCliente('cli-1111-2222-3333-4444');
    expect(mockRepo.cambiarEstadoActivo).toHaveBeenCalledWith('cli-1111-2222-3333-4444', false);
    expect(result.activo).toBe(false);
  });

  it('activarCliente() cambia activo a true', async () => {
    const result = await service.activarCliente('cli-2222-3333-4444-5555');
    expect(mockRepo.cambiarEstadoActivo).toHaveBeenCalledWith('cli-2222-3333-4444-5555', true);
    expect(result.activo).toBe(true);
  });
});
