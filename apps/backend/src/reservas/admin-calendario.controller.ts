import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  type AdminCalendarioResponse,
  type ConsultaCalendarioAdminQuery,
} from '@barberia-sodix/shared';
import { AdminCalendarioService } from './admin-calendario.service';

/**
 * Controlador administrativo para el Calendario General del Local (F-36, T-063).
 * - Protegido estrictamente con @Roles('ADMINISTRADOR', 'SUPER_ADMIN').
 */
@Controller('admin/calendario')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminCalendarioController {
  constructor(private readonly adminCalendarioService: AdminCalendarioService) {}

  /**
   * Obtiene todas las reservas de todos los peluqueros en un rango de fechas (F-36, T-063).
   * Parámetros opcionales: ?desde=YYYY-MM-DD, ?hasta=YYYY-MM-DD, ?fecha=YYYY-MM-DD, ?vista=semana|dia|mes|rango, ?peluqueroId=UUID.
   */
  @Get()
  async obtenerCalendario(
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
    @Query('fecha') fecha?: string,
    @Query('vista') vista?: any,
    @Query('peluqueroId') peluqueroId?: string,
  ): Promise<AdminCalendarioResponse> {
    const query: ConsultaCalendarioAdminQuery = {
      desde,
      hasta,
      fechaInicio,
      fechaFin,
      fecha,
      vista,
      peluqueroId,
    };
    return await this.adminCalendarioService.obtenerCalendarioGeneral(query);
  }
}
