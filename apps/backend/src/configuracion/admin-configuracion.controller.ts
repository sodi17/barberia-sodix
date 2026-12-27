import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  actualizarConfiguracionAdminSchema,
  type ActualizarConfiguracionAdminInput,
  type ConfiguracionAdminDto,
} from '@barberia-sodix/shared';
import { ConfiguracionService } from './configuracion.service';

@Controller('admin/configuracion')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminConfiguracionController {
  constructor(private readonly configService: ConfiguracionService) {}

  /**
   * Obtiene todos los parámetros de configuración global del local tipados (F-41, F-42, T-073).
   */
  @Get()
  async obtenerConfiguracion(): Promise<ConfiguracionAdminDto> {
    return await this.configService.obtenerConfiguracionAdmin();
  }

  /**
   * Actualiza uno o múltiples parámetros de configuración global (F-41, F-42, RN-13-bis, RN-17, T-073).
   */
  @Patch()
  @UsePipes(new ZodValidationPipe(actualizarConfiguracionAdminSchema))
  async actualizarConfiguracion(
    @Body() body: ActualizarConfiguracionAdminInput,
  ): Promise<ConfiguracionAdminDto> {
    return await this.configService.actualizarConfiguracionAdmin(body);
  }
}
