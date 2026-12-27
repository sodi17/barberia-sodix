import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  actualizarEstadoBarberiaSchema,
  crearBarberiaSuperAdminSchema,
  type ActualizarEstadoBarberiaInput,
  type BarberiaAdminDto,
  type BarberiaSuperAdminItemDto,
  type CrearBarberiaSuperAdminInput,
} from '@barberia-sodix/shared';
import { BarberiasService } from './barberias.service';

@Controller('superadmin/barberias')
@UseGuards(AuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
export class SuperAdminBarberiasController {
  constructor(private readonly barberiasService: BarberiasService) {}

  @Get()
  async listar(): Promise<BarberiaSuperAdminItemDto[]> {
    return await this.barberiasService.listarSuperAdmin();
  }

  @Post()
  @UsePipes(new ZodValidationPipe(crearBarberiaSuperAdminSchema))
  async crear(
    @Body() dto: CrearBarberiaSuperAdminInput,
  ): Promise<BarberiaAdminDto> {
    return await this.barberiasService.crearSuperAdmin(dto);
  }

  @Patch(':id/estado')
  async actualizarEstado(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(new ZodValidationPipe(actualizarEstadoBarberiaSchema))
    dto: ActualizarEstadoBarberiaInput,
  ): Promise<BarberiaAdminDto> {
    return await this.barberiasService.actualizarEstadoSuperAdmin(id, dto.activa);
  }
}
