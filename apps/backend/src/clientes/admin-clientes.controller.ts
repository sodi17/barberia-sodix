import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  consultaClientesAdminSchema,
  type ConsultaClientesAdminQuery,
} from '@barberia-sodix/shared';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AdminClientesService } from './admin-clientes.service';

/**
 * Controlador administrativo para la gestión de clientes (F-38, RN-08, T-069).
 * - Protegido estrictamente con @Roles('ADMINISTRADOR', 'SUPER_ADMIN').
 */
@Controller('admin/clientes')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminClientesController {
  constructor(private readonly adminClientesService: AdminClientesService) {}

  /**
   * Obtiene el listado de clientes (activos e inactivos) con filtros, paginación y métricas (F-38, T-069).
   */
  @Get()
  async obtenerTodos(
    @Query(new ZodValidationPipe(consultaClientesAdminSchema))
    query: ConsultaClientesAdminQuery,
  ) {
    return await this.adminClientesService.obtenerClientes(query);
  }

  /**
   * Obtiene el detalle de un cliente específico por ID.
   */
  @Get(':id')
  async obtenerPorId(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
  ) {
    return await this.adminClientesService.obtenerPorId(id);
  }

  /**
   * Desactiva la cuenta de un cliente (baja lógica: activo = false, nunca DELETE) (F-38, RN-08, T-069).
   */
  @Post(':id/desactivar')
  async desactivar(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
  ) {
    return await this.adminClientesService.desactivarCliente(id);
  }

  /**
   * Reactiva la cuenta de un cliente previamente desactivado (T-069).
   */
  @Post(':id/activar')
  async activar(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
  ) {
    return await this.adminClientesService.activarCliente(id);
  }
}
