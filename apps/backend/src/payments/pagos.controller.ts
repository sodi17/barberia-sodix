import { Controller, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CustomThrottlerGuard } from '../common/guards/custom-throttler.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  crearPagoSchema,
  type CrearPagoDto,
} from '@barberia-sodix/shared';
import { PagosService, type RespuestaPagoExitoso } from './pagos.service';

@Controller('pagos')
@UseGuards(AuthGuard, RolesGuard)
export class PagosController {
  constructor(private readonly pagosService: PagosService) {}

  /**
   * Procesa el pago de una reserva con Culqi.
   * Protegido con @Roles('CLIENTE'), validación Zod estricta (.strict()),
   * validación IDOR, Idempotencia por reservaId y rate limiting (5 intentos/minuto, T-047).
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  @Roles('CLIENTE')
  @UseGuards(CustomThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async procesarPago(
    @CurrentUser('sub') clienteId: string,
    @CurrentUser('email') clienteEmail: string,
    @Body(new ZodValidationPipe(crearPagoSchema)) dto: CrearPagoDto,
  ): Promise<RespuestaPagoExitoso> {
    return await this.pagosService.procesarPago(clienteId, clienteEmail, dto);
  }
}
