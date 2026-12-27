import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  crearServicioSchema,
  type CrearServicioInput,
  actualizarServicioSchema,
  type ActualizarServicioInput,
} from '@barberia-sodix/shared';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ServiciosService } from './servicios.service';

/**
 * Controlador administrativo para la gestión del catálogo de servicios (F-30, T-057, T-058).
 * - Protegido estrictamente con @Roles('ADMINISTRADOR', 'SUPER_ADMIN').
 */
@Controller('admin/servicios')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminServiciosController {
  constructor(private readonly serviciosService: ServiciosService) {}

  /**
   * Obtiene la lista completa de servicios (activos e inactivos) (T-057).
   */
  @Get()
  async obtenerTodos() {
    return await this.serviciosService.obtenerTodosLosServicios();
  }

  /**
   * Crea un nuevo servicio en el catálogo (T-057).
   */
  @Post()
  async crear(
    @Body(new ZodValidationPipe(crearServicioSchema)) dto: CrearServicioInput,
  ) {
    return await this.serviciosService.crearServicio(dto);
  }

  /**
   * Actualiza los datos de un servicio existente (T-058, F-30).
   */
  @Patch(':id')
  async actualizar(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
    @Body(new ZodValidationPipe(actualizarServicioSchema)) dto: ActualizarServicioInput,
  ) {
    return await this.serviciosService.actualizarServicio(id, dto);
  }

  /**
   * Desactiva lógicamente un servicio (activo = false, nunca DELETE) (T-058, RN-08).
   */
  @Post(':id/desactivar')
  async desactivar(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
  ) {
    return await this.serviciosService.desactivarServicio(id);
  }
}

