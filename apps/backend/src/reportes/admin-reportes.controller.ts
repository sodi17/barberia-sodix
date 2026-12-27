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
  consultaReportesAdminSchema,
  consultaComisionesBarberosSchema,
  type AdminReportesResponse,
  type ComisionesBarberosResponse,
  type ConsultaComisionesBarberosInput,
  type ConsultaReportesAdminInput,
} from '@barberia-sodix/shared';
import { ReportesService } from './reportes.service';

@Controller('admin/reportes')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR', 'SUPER_ADMIN')
export class AdminReportesController {
  constructor(private readonly reportesService: ReportesService) {}

  /**
   * Endpoint unificado de reportes de negocio para el administrador (F-37, T-072).
   */
  @Get()
  @UsePipes(new ZodValidationPipe(consultaReportesAdminSchema))
  async obtenerReportes(
    @Query() query: ConsultaReportesAdminInput,
  ): Promise<AdminReportesResponse> {
    const [
      citasPorPeriodo,
      serviciosMasSolicitados,
      tasaNoShow,
      ocupacionPeluqueros,
    ] = await Promise.all([
      this.reportesService.citasPorPeriodo({
        desde: query.desde,
        hasta: query.hasta,
        agrupacion: query.agrupacion,
      }),
      this.reportesService.serviciosMasSolicitados({
        desde: query.desde,
        hasta: query.hasta,
        limite: query.limiteServicios,
      }),
      this.reportesService.tasaNoShow({
        desde: query.desde,
        hasta: query.hasta,
      }),
      this.reportesService.ocupacionPorPeluquero({
        desde: query.desde,
        hasta: query.hasta,
        peluqueroId: query.peluqueroId,
      }),
    ]);

    const ingresosEstimados = serviciosMasSolicitados.servicios.reduce(
      (acc, s) => acc + s.ingresosEstimados,
      0,
    );

    return {
      desde: query.desde,
      hasta: query.hasta,
      kpis: {
        totalCitas: citasPorPeriodo.totalCitas,
        ingresosEstimados: Number(ingresosEstimados.toFixed(2)),
        tasaNoShow: tasaNoShow.tasaNoShow,
        ocupacionPromedio: ocupacionPeluqueros.tasaOcupacionPromedio,
      },
      citasPorPeriodo,
      serviciosMasSolicitados,
      tasaNoShow,
      ocupacionPeluqueros,
    };
  }

  /**
   * Reporte de liquidación / comisiones a pagar a cada barbero en el período.
   */
  @Get('comisiones')
  @UsePipes(new ZodValidationPipe(consultaComisionesBarberosSchema))
  async obtenerComisionesBarberos(
    @Query() query: ConsultaComisionesBarberosInput,
  ): Promise<ComisionesBarberosResponse> {
    return await this.reportesService.comisionesPorBarbero(
      query.desde,
      query.hasta,
    );
  }
}
