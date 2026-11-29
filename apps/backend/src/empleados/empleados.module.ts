import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { PeluqueroController } from './peluquero.controller';
import { AdminEmpleadosController } from './admin-empleados.controller';
import { PeluqueroService } from './peluquero.service';
import { PeluqueroRepository } from './peluquero.repository';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [PeluqueroController, AdminEmpleadosController],
  providers: [PeluqueroService, PeluqueroRepository],
  exports: [PeluqueroService, PeluqueroRepository],
})
export class EmpleadosModule {}

