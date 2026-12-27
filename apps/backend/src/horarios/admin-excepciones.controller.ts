import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  crearExcepcionAdminSchema,
  type CrearExcepcionAdminInput,
} from '@barberia-sodix/shared';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ExcepcionesService } from './excepciones.service';

/**
 * Controlador administrativo para la gestión de excepciones de horario y feriados (F-33, T-062).
 * - Protegido estrictamente para @Roles('ADMINISTRADOR', 'SUPER_ADMIN').
 */
@Controller('admin/excepciones')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminExcepcionesController {
  constructor(private readonly excepcionesService: ExcepcionesService) {}

  /**
   * Lista todas las excepciones de horario (globales del local y por peluquero) (T-062, F-33).
   */
  @Get()
  async listar(
    @Query('peluqueroId') peluqueroId?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    return await this.excepcionesService.listarExcepciones({
      peluqueroId: peluqueroId !== undefined ? peluqueroId : undefined,
      desde,
      hasta,
    });
  }

  /**
   * Crea una excepción de horario global (peluqueroId=null) o específica para un peluquero (T-062, F-33).
   */
  @Post()
  async crear(
    @Body(new ZodValidationPipe(crearExcepcionAdminSchema))
    dto: CrearExcepcionAdminInput,
  ) {
    return await this.excepcionesService.crearExcepcion(dto);
  }

  /**
   * Elimina una excepción de horario por su ID (T-062, F-33).
   */
  @Delete(':id')
  async eliminar(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
  ) {
    return await this.excepcionesService.eliminarExcepcion(id);
  }
}
