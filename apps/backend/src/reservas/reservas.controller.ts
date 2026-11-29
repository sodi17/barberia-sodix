import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CustomThrottlerGuard } from '../common/guards/custom-throttler.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  crearReservaSchema,
  reprogramarReservaSchema,
  type CrearReservaDto,
  type ReprogramarReservaDto,
} from '@barberia-sodix/shared';
import {
  ReservasService,
  type ReservaCreadaResponse,
  type MisReservasResponse,
  type ReservaItemDto,
  type CancelacionReservaResponse,
  type ReprogramacionReservaResponse,
} from './reservas.service';

@Controller('reservas')
@UseGuards(AuthGuard, RolesGuard)
export class ReservasController {
  constructor(private readonly reservasService: ReservasService) {}

  /**
   * Obtiene el listado de reservas del cliente autenticado separadas en próximas e historial (T-049 / F-11).
   * Protegido contra IDOR: clienteId se extrae estrictamente del JWT con @CurrentUser('sub').
   */
  @Get('mias')
  @Roles('CLIENTE')
  async listarMias(
    @CurrentUser('sub') clienteId: string,
  ): Promise<MisReservasResponse> {
    return await this.reservasService.listarMias(clienteId);
  }

  /**
   * Obtiene el detalle de una reserva específica para el cliente autenticado (T-050 / F-15, F-17).
   * Protegido contra IDOR: valida que la reserva pertenezca al usuario autenticado (403 si pertenece a otro).
   */
  @Get(':id')
  @Roles('CLIENTE')
  async obtenerDetalle(
    @Param('id') id: string,
    @CurrentUser('sub') clienteId: string,
  ): Promise<ReservaItemDto> {
    return await this.reservasService.obtenerDetalle(id, clienteId);
  }

  /**
   * Cancela una reserva y procesa el reembolso automático del monto de abono si está dentro del plazo (RN-05, RN-14, CU-08, T-051).
   * Protegido contra IDOR (@CurrentUser('sub')).
   */
  @Post(':id/cancelar')
  @Roles('CLIENTE')
  @HttpCode(HttpStatus.OK)
  async cancelar(
    @Param('id') id: string,
    @CurrentUser('sub') clienteId: string,
  ): Promise<CancelacionReservaResponse> {
    return await this.reservasService.cancelar(id, clienteId);
  }

  /**
   * Reprograma una reserva del cliente cancelando la original y creando una nueva en PENDIENTE_PAGO (F-13, CU-07, RN-05, T-052).
   * Protegido contra IDOR (@CurrentUser('sub')).
   */
  @Post(':id/reprogramar')
  @Roles('CLIENTE')
  @HttpCode(HttpStatus.OK)
  async reprogramar(
    @Param('id') id: string,
    @CurrentUser('sub') clienteId: string,
    @Body(new ZodValidationPipe(reprogramarReservaSchema))
    dto: ReprogramarReservaDto,
  ): Promise<ReprogramacionReservaResponse> {
    return await this.reservasService.reprogramar(id, clienteId, dto);
  }

  /**
   * Crea una nueva reserva en estado PENDIENTE_PAGO para el cliente autenticado.
   * Protegido contra IDOR (@CurrentUser) y rate limiting (10 peticiones/minuto, T-047).
   */
  @Post()
  @Roles('CLIENTE')
  @UseGuards(CustomThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async crear(
    @CurrentUser('sub') clienteId: string,
    @Body(new ZodValidationPipe(crearReservaSchema)) dto: CrearReservaDto,
  ): Promise<ReservaCreadaResponse> {
    return await this.reservasService.crear(clienteId, dto);
  }
}
