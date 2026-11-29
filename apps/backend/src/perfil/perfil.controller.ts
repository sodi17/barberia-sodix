import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { updateProfileSchema, type UpdateProfileInput } from '@barberia-sodix/shared';
import { AuthGuard } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PerfilService } from './perfil.service';

@Controller('perfil')
@UseGuards(AuthGuard)
export class PerfilController {
  constructor(private readonly perfilService: PerfilService) {}

  @Get()
  async obtenerPerfil(@CurrentUser('sub') usuarioId: string) {
    return this.perfilService.obtenerPerfil(usuarioId);
  }

  @Patch()
  async actualizarPerfil(
    @CurrentUser('sub') usuarioId: string,
    @Body(new ZodValidationPipe(updateProfileSchema)) dto: UpdateProfileInput,
  ) {
    return this.perfilService.actualizarPerfil(usuarioId, dto);
  }
}
