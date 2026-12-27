import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  crearPeluqueroSchema,
  type CrearPeluqueroInput,
  actualizarPeluqueroSchema,
  type ActualizarPeluqueroInput,
  actualizarHorarioPeluqueroSchema,
  type ActualizarHorarioPeluqueroInput,
} from '@barberia-sodix/shared';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PeluqueroService } from './peluquero.service';

/**
 * Controlador administrativo para la gestión de empleados/peluqueros (F-31, F-32, T-059, T-060, T-061, D-008).
 * - Protegido estrictamente con @Roles('ADMINISTRADOR', 'SUPER_ADMIN').
 */
@Controller('admin/empleados')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminEmpleadosController {
  constructor(private readonly peluqueroService: PeluqueroService) {}

  /**
   * Obtiene la lista completa de peluqueros (activos e inactivos) (T-059, F-31).
   */
  @Get()
  async obtenerTodos() {
    return await this.peluqueroService.obtenerTodosLosPeluqueros();
  }

  /**
   * Da de alta un nuevo peluquero en el sistema con rol='PELUQUERO' y su perfil (T-059, F-31).
   */
  @Post()
  async crear(
    @Body(new ZodValidationPipe(crearPeluqueroSchema)) dto: CrearPeluqueroInput,
  ) {
    return await this.peluqueroService.crearPeluquero(dto);
  }

  /**
   * Actualiza los datos de un peluquero existente (T-060, F-31).
   */
  @Patch(':id')
  async actualizar(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
    @Body(new ZodValidationPipe(actualizarPeluqueroSchema)) dto: ActualizarPeluqueroInput,
  ) {
    return await this.peluqueroService.actualizarPeluquero(id, dto);
  }

  /**
   * Desactiva lógicamente un peluquero (activo = false, nunca DELETE) (T-060, RN-08).
   */
  @Post(':id/desactivar')
  async desactivar(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
  ) {
    return await this.peluqueroService.desactivarPeluquero(id);
  }

  /**
   * Obtiene los bloques de horario laboral de un peluquero (T-061, F-32).
   */
  @Get(':id/horario')
  async obtenerHorario(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
  ) {
    return await this.peluqueroService.obtenerHorario(id);
  }

  /**
   * Reemplaza el horario laboral semanal completo de un peluquero (T-061, F-32).
   */
  @Put(':id/horario')
  async reemplazarHorario(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 400 })) id: string,
    @Body(new ZodValidationPipe(actualizarHorarioPeluqueroSchema))
    dto: ActualizarHorarioPeluqueroInput,
  ) {
    return await this.peluqueroService.reemplazarHorario(id, dto);
  }
}

