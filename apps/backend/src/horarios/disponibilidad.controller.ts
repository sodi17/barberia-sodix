import { Controller, Get, Query } from '@nestjs/common';
import {
  consultarDisponibilidadQuerySchema,
  type ConsultarDisponibilidadQuery,
} from '@barberia-sodix/shared';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { DisponibilidadService, type BloqueDisponibilidad } from './disponibilidad.service';

export interface DisponibilidadResponse {
  fecha: string;
  servicioId: string;
  peluqueroId: string | null;
  bloques: BloqueDisponibilidad[];
}

@Controller('disponibilidad')
export class DisponibilidadController {
  constructor(private readonly disponibilidadService: DisponibilidadService) {}

  /**
   * Endpoint público para consultar los horarios disponibles.
   * Sin Guard (api.md §4 y §8.1).
   */
  @Get()
  async consultarDisponibilidad(
    @Query(new ZodValidationPipe(consultarDisponibilidadQuerySchema))
    query: ConsultarDisponibilidadQuery,
  ): Promise<DisponibilidadResponse> {
    const bloques = await this.disponibilidadService.obtenerDisponibilidad({
      servicioId: query.servicioId,
      fecha: query.fecha,
      peluqueroId: query.peluqueroId,
    });

    return {
      fecha: query.fecha,
      servicioId: query.servicioId,
      peluqueroId: query.peluqueroId ?? null,
      bloques,
    };
  }
}
