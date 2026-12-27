import { Module, forwardRef } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { BarberiasRepository } from './barberias.repository';
import { BarberiasService } from './barberias.service';
import { BarberiasController } from './barberias.controller';
import { AdminBarberiaController } from './admin-barberia.controller';
import { SuperAdminBarberiasController } from './superadmin-barberias.controller';

@Module({
  imports: [DatabaseModule, forwardRef(() => AuthModule)],
  controllers: [
    BarberiasController,
    AdminBarberiaController,
    SuperAdminBarberiasController,
  ],
  providers: [BarberiasRepository, BarberiasService],
  exports: [BarberiasRepository, BarberiasService],
})
export class BarberiasModule {}
