import {
  Controller,
  Get,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  consultaCajaDiariaSchema,
  type CajaDiariaResponse,
  type ConsultaCajaDiariaInput,
} from '@barberia-sodix/shared';
import { CajaService } from './caja.service';

@Controller('admin/caja')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminCajaController {
  constructor(private readonly cajaService: CajaService) {}

  @Get()
  @UsePipes(new ZodValidationPipe(consultaCajaDiariaSchema))
  async obtenerCajaDiaria(
    @Query() query: ConsultaCajaDiariaInput,
  ): Promise<CajaDiariaResponse> {
    return await this.cajaService.obtenerCajaDiaria(query.fecha);
  }
}
