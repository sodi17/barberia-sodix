import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { EmpleadosModule } from '../empleados/empleados.module';
import { DisponibilidadController } from './disponibilidad.controller';
import { DisponibilidadService } from './disponibilidad.service';
import { AdminExcepcionesController } from './admin-excepciones.controller';
import { ExcepcionesService } from './excepciones.service';
import { ExcepcionesRepository } from './excepciones.repository';

@Module({
  imports: [DatabaseModule, AuthModule, EmpleadosModule],
  controllers: [DisponibilidadController, AdminExcepcionesController],
  providers: [
    DisponibilidadService,
    ExcepcionesService,
    ExcepcionesRepository,
  ],
  exports: [DisponibilidadService, ExcepcionesService, ExcepcionesRepository],
})
export class HorariosModule {}

