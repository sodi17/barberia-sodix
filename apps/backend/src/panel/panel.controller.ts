import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  actualizarPerfilPeluqueroSchema,
  crearBloqueoSchema,
  type ActualizarPerfilPeluqueroInput,
  type CrearBloqueoInput,
} from '@barberia-sodix/shared';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  PanelService,
  type AccionCitaResponseDto,
  type AgendaResponseDto,
  type BloqueoResponseDto,
  type CitaAgendaDto,
  type NotificacionesResponseDto,
  type PerfilPeluqueroResponseDto,
} from './panel.service';

@Controller('panel')
@UseGuards(AuthGuard, RolesGuard)
export class PanelController {
  constructor(private readonly panelService: PanelService) {}

  /**
   * Endpoint para consultar los datos del perfil propio del peluquero (F-24, T-056).
   * - Protegido contra IDOR: no acepta :id en la ruta, se extrae de @CurrentUser('sub').
   */
  @Get('perfil')
  @Roles('PELUQUERO')
  async obtenerPerfil(
    @CurrentUser('sub') peluqueroId: string,
  ): Promise<PerfilPeluqueroResponseDto> {
    return await this.panelService.obtenerPerfil(peluqueroId);
  }

  /**
   * Endpoint para actualizar datos profesionales del propio perfil del peluquero (F-24, T-056).
   * - Protegido contra IDOR: actualiza únicamente el perfil del usuario autenticado.
   */
  @Patch('perfil')
  @Roles('PELUQUERO')
  async actualizarPerfil(
    @CurrentUser('sub') peluqueroId: string,
    @Body(new ZodValidationPipe(actualizarPerfilPeluqueroSchema)) dto: ActualizarPerfilPeluqueroInput,
  ): Promise<PerfilPeluqueroResponseDto> {
    return await this.panelService.actualizarPerfil(peluqueroId, dto);
  }

  /**
   * Endpoint de la agenda del peluquero autenticado con soporte multivista (Día, Semana, Mes, Rango) (F-20, T-053).
   * - Protegido contra IDOR: peluqueroId se extrae estrictamente del JWT con @CurrentUser('sub').
   * - Restringido exclusivamente al rol PELUQUERO con @Roles('PELUQUERO').
   * - Parámetros opcionales: ?fecha=YYYY-MM-DD, ?fechaInicio=YYYY-MM-DD, ?fechaFin=YYYY-MM-DD, ?vista=dia|semana|mes|rango.
   */
  @Get('agenda')
  @Roles('PELUQUERO')
  async obtenerAgenda(
    @CurrentUser('sub') peluqueroId: string,
    @Query('fecha') fecha?: string,
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
    @Query('vista') vista?: any,
  ): Promise<AgendaResponseDto> {
    return await this.panelService.obtenerAgenda(peluqueroId, {
      fecha,
      fechaInicio,
      fechaFin,
      vista,
    });
  }

  /**
   * Endpoint para consultar el detalle de una cita propia del peluquero (F-21, T-054).
   * - Protegido contra IDOR: el service valida que la reserva pertenezca al usuario autenticado.
   */
  @Get('agenda/:id')
  @Roles('PELUQUERO')
  async obtenerDetalleCita(
    @CurrentUser('sub') peluqueroId: string,
    @Param('id') citaId: string,
  ): Promise<CitaAgendaDto> {
    return await this.panelService.obtenerDetalleCita(peluqueroId, citaId);
  }

  /**
   * Endpoint para marcar una cita como COMPLETADA (F-22, RN-07, T-054).
   * - Solo permite transición desde CONFIRMADA.
   * - Protegido contra IDOR.
   */
  @Post('agenda/:id/completar')
  @Roles('PELUQUERO')
  async completarCitaPost(
    @CurrentUser('sub') peluqueroId: string,
    @Param('id') citaId: string,
  ): Promise<AccionCitaResponseDto> {
    return await this.panelService.completarCita(peluqueroId, citaId);
  }

  @Patch('agenda/:id/completar')
  @Roles('PELUQUERO')
  async completarCitaPatch(
    @CurrentUser('sub') peluqueroId: string,
    @Param('id') citaId: string,
  ): Promise<AccionCitaResponseDto> {
    return await this.panelService.completarCita(peluqueroId, citaId);
  }

  /**
   * Endpoint para marcar una cita como NO_SHOW (F-22, RN-07, T-054).
   * - Solo permite transición desde CONFIRMADA.
   * - Protegido contra IDOR.
   */
  @Post('agenda/:id/no-show')
  @Roles('PELUQUERO')
  async marcarNoShowPost(
    @CurrentUser('sub') peluqueroId: string,
    @Param('id') citaId: string,
  ): Promise<AccionCitaResponseDto> {
    return await this.panelService.marcarNoShow(peluqueroId, citaId);
  }

  @Patch('agenda/:id/no-show')
  @Roles('PELUQUERO')
  async marcarNoShowPatch(
    @CurrentUser('sub') peluqueroId: string,
    @Param('id') citaId: string,
  ): Promise<AccionCitaResponseDto> {
    return await this.panelService.marcarNoShow(peluqueroId, citaId);
  }

  /**
   * Endpoint para crear un bloqueo de horario propio (F-23, T-055).
   * - Restringido exclusivamente al rol PELUQUERO.
   * - Inyecta forzosamente peluqueroId desde JWT.
   */
  @Post('bloqueos')
  @Roles('PELUQUERO')
  async crearBloqueo(
    @CurrentUser('sub') peluqueroId: string,
    @Body(new ZodValidationPipe(crearBloqueoSchema)) dto: CrearBloqueoInput,
  ): Promise<BloqueoResponseDto> {
    return await this.panelService.crearBloqueo(peluqueroId, dto);
  }

  /**
   * Endpoint de notificaciones in-app para el panel del peluquero (T-077).
   * - Retorna las reservas confirmadas en las últimas 48h asignadas al peluquero.
   * - Restringido exclusivamente al rol PELUQUERO con @Roles('PELUQUERO').
   * - Protegido contra IDOR: peluqueroId se extrae estrictamente del JWT con @CurrentUser('sub').
   */
  @Get('notificaciones')
  @Roles('PELUQUERO')
  async obtenerNotificaciones(
    @CurrentUser('sub') peluqueroId: string,
  ): Promise<NotificacionesResponseDto> {
    return await this.panelService.obtenerNotificaciones(peluqueroId);
  }
}
