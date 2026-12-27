import { Controller, Get, Param } from '@nestjs/common';
import type { BarberiaPublicaDto } from '@barberia-sodix/shared';
import { BarberiasService } from './barberias.service';

@Controller('b')
export class BarberiasController {
  constructor(private readonly barberiasService: BarberiasService) {}

  @Get(':slug')
  async obtenerPublica(@Param('slug') slug: string): Promise<BarberiaPublicaDto> {
    return await this.barberiasService.obtenerPublicaPorSlug(slug);
  }
}
