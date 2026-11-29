import { Controller, Get } from '@nestjs/common';
import { PeluqueroService } from './peluquero.service';

@Controller('peluqueros')
export class PeluqueroController {
  constructor(private readonly peluqueroService: PeluqueroService) {}

  @Get()
  obtenerPeluquerosActivos() {
    return this.peluqueroService.obtenerPeluquerosActivos();
  }
}
