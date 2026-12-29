import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  actualizarCredencialesCulqiSchema,
  actualizarCredencialesSmtpSchema,
  actualizarIdentidadBarberiaSchema,
  type ActualizarCredencialesCulqiInput,
  type ActualizarCredencialesSmtpInput,
  type ActualizarIdentidadBarberiaInput,
  type BarberiaAdminDto,
} from '@barberia-sodix/shared';
import { BarberiasService } from './barberias.service';

@Controller('admin/barberia')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminBarberiaController {
  constructor(private readonly barberiasService: BarberiasService) {}

  @Get()
  async obtenerMiBarberia(
    @CurrentUser('barberiaId') barberiaId?: string,
  ): Promise<BarberiaAdminDto> {
    return await this.barberiasService.obtenerAdmin(barberiaId);
  }

  @Patch()
  async actualizarIdentidad(
    @Body(new ZodValidationPipe(actualizarIdentidadBarberiaSchema))
    dto: ActualizarIdentidadBarberiaInput,
    @CurrentUser('barberiaId') barberiaId?: string,
  ): Promise<BarberiaAdminDto> {
    return await this.barberiasService.actualizarIdentidad(barberiaId, dto);
  }

  @Put('culqi')
  async actualizarCredencialesCulqi(
    @Body(new ZodValidationPipe(actualizarCredencialesCulqiSchema))
    dto: ActualizarCredencialesCulqiInput,
    @CurrentUser('barberiaId') barberiaId?: string,
  ): Promise<BarberiaAdminDto> {
    return await this.barberiasService.actualizarCredencialesCulqi(barberiaId, dto);
  }

  @Put('smtp')
  async actualizarCredencialesSmtp(
    @Body(new ZodValidationPipe(actualizarCredencialesSmtpSchema))
    dto: ActualizarCredencialesSmtpInput,
    @CurrentUser('barberiaId') barberiaId?: string,
  ): Promise<BarberiaAdminDto> {
    return await this.barberiasService.actualizarCredencialesSmtp(barberiaId, dto);
  }

  @Post('culqi/validar')
  async validarCulqi(@CurrentUser('barberiaId') barberiaId?: string) {
    return await this.barberiasService.validarCredencialesCulqi(barberiaId);
  }

  @Post('smtp/probar')
  async probarVentaEmail(
    @Body() body: { emailDestino?: string },
    @CurrentUser('barberiaId') barberiaId?: string,
    @CurrentUser('email') adminEmail?: string,
  ) {
    return await this.barberiasService.enviarVentaPruebaEmail(
      barberiaId,
      body?.emailDestino,
      adminEmail,
    );
  }
}
