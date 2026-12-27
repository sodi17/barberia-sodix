import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  consultaReservasAdminSchema,
  crearReservaManualAdminSchema,
  reasignarReservaAdminSchema,
  reembolsarReservaAdminSchema,
  registrarCobroLocalSchema,
  type ConsultaReservasAdminQuery,
  type AdminReservasResponse,
  type CrearReservaManualAdminInput,
  type ReasignarReservaAdminInput,
  type ReembolsarReservaAdminInput,
  type RegistrarCobroLocalInput,
} from '@barberia-sodix/shared';
import { AdminReservasService } from './admin-reservas.service';

@Controller('admin/reservas')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminReservasController {
  constructor(private readonly adminReservasService: AdminReservasService) {}

  /**
   * Listado completo y búsqueda de todas las reservas de la barbería (F-34, T-065).
   */
  @Get()
  @UsePipes(new ZodValidationPipe(consultaReservasAdminSchema))
  async listarReservas(
    @Query() query: ConsultaReservasAdminQuery,
  ): Promise<AdminReservasResponse> {
    return await this.adminReservasService.listarReservas(query);
  }

  /**
   * Creación manual de reservas por el Administrador (F-35, F-42, RN-17, T-066).
   */
  @Post()
  @UsePipes(new ZodValidationPipe(crearReservaManualAdminSchema))
  async crearReservaManual(
    @Body() dto: CrearReservaManualAdminInput,
  ) {
    return await this.adminReservasService.crearReservaManual(dto);
  }

  /**
   * Reasignación de peluquero para una reserva existente (F-34, T-067).
   */
  @Post(':id/reasignar')
  async reasignarPeluquero(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(reasignarReservaAdminSchema))
    dto: ReasignarReservaAdminInput,
  ) {
    return await this.adminReservasService.reasignarPeluquero(id, dto);
  }

  /**
   * Cancelación administrativa de reserva sin límite de plazo (F-34, T-068).
   */
  @Post(':id/cancelar')
  async cancelarReservaAdmin(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return await this.adminReservasService.cancelarReservaAdmin(id);
  }

  /**
   * Reembolso manual de reserva pagada (F-40, RN-14, T-068).
   */
  @Post(':id/reembolsar')
  async reembolsarReservaAdmin(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(reembolsarReservaAdminSchema))
    dto?: ReembolsarReservaAdminInput,
  ) {
    return await this.adminReservasService.reembolsarReservaAdmin(id, dto);
  }

  /**
   * Registra el cobro en persona (Efectivo, Yape o Tarjeta) del saldo pendiente de una reserva.
   */
  @Post(':id/cobrar-local')
  async registrarCobroLocal(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(registrarCobroLocalSchema))
    dto: RegistrarCobroLocalInput,
    @CurrentUser('id') adminUsuarioId?: string,
  ) {
    return await this.adminReservasService.registrarCobroLocal(
      id,
      dto,
      adminUsuarioId,
    );
  }
}



