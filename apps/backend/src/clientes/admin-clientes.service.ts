import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AdminClientesResponse,
  ConsultaClientesAdminInput,
  ItemClienteAdminDto,
} from '@barberia-sodix/shared';
import {
  AdminClientesRepository,
  type FilaClienteAdmin,
} from './admin-clientes.repository';

@Injectable()
export class AdminClientesService {
  constructor(private readonly adminClientesRepo: AdminClientesRepository) {}

  /**
   * Obtiene el listado paginado de clientes con filtros y resumen métrico (F-38, T-069).
   */
  async obtenerClientes(
    query?: ConsultaClientesAdminInput,
  ): Promise<AdminClientesResponse> {
    const q = (query?.busqueda || query?.q || '').trim();
    const estado = query?.estado || 'TODOS';
    const orden = query?.orden || 'DESC';
    const pagina = Math.max(1, Number(query?.pagina || 1));
    const limite = Math.max(1, Math.min(100, Number(query?.limite || 20)));
    const offset = (pagina - 1) * limite;

    const [filas, total, resumen] = await Promise.all([
      this.adminClientesRepo.listarClientes({
        busqueda: q,
        estado,
        orden,
        limite,
        offset,
      }),
      this.adminClientesRepo.contarClientes({
        busqueda: q,
        estado,
      }),
      this.adminClientesRepo.obtenerResumenGlobal(),
    ]);

    const totalPaginas = Math.ceil(total / limite) || 1;

    return {
      clientes: filas.map((f) => this.mapearCliente(f)),
      total,
      pagina,
      totalPaginas,
      limite,
      resumen,
    };
  }

  /**
   * Obtiene el detalle de un cliente por su ID.
   */
  async obtenerPorId(id: string): Promise<ItemClienteAdminDto> {
    const cliente = await this.adminClientesRepo.buscarClientePorId(id);
    if (!cliente) {
      throw new NotFoundException({
        error: {
          code: 'CLIENTE_NO_ENCONTRADO',
          message: 'El cliente solicitado no existe o no tiene rol CLIENTE.',
        },
      });
    }
    return this.mapearCliente(cliente);
  }

  /**
   * Desactiva lógicamente un cliente (activo = false, nunca DELETE) (F-38, RN-08, T-069).
   */
  async desactivarCliente(id: string): Promise<ItemClienteAdminDto> {
    await this.obtenerPorId(id);
    const actualizado = await this.adminClientesRepo.cambiarEstadoActivo(id, false);
    return this.mapearCliente(actualizado!);
  }

  /**
   * Reactiva un cliente previamente desactivado (activo = true) (T-069).
   */
  async activarCliente(id: string): Promise<ItemClienteAdminDto> {
    await this.obtenerPorId(id);
    const actualizado = await this.adminClientesRepo.cambiarEstadoActivo(id, true);
    return this.mapearCliente(actualizado!);
  }

  private mapearCliente(fila: FilaClienteAdmin): ItemClienteAdminDto {
    const createdDate =
      typeof fila.createdAt === 'string'
        ? new Date(fila.createdAt)
        : fila.createdAt;

    return {
      id: fila.id,
      nombre: fila.nombre,
      email: fila.email,
      telefono: fila.telefono,
      rol: 'CLIENTE',
      activo: Boolean(fila.activo),
      createdAt: createdDate.toISOString(),
      totalReservas: Number(fila.totalReservas || 0),
    };
  }
}
