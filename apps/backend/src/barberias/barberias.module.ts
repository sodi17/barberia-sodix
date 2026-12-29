import { Module, forwardRef } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { EmailModule } from '../email/email.module';
import { BarberiasRepository } from './barberias.repository';
import { BarberiasService } from './barberias.service';
import { BarberiasController } from './barberias.controller';
import { AdminBarberiaController } from './admin-barberia.controller';
import { SuperAdminBarberiasController } from './superadmin-barberias.controller';

@Module({
  imports: [DatabaseModule, forwardRef(() => AuthModule), EmailModule],
  controllers: [
    BarberiasController,
    AdminBarberiaController,
    SuperAdminBarberiasController,
  ],
  providers: [BarberiasRepository, BarberiasService],
  exports: [BarberiasRepository, BarberiasService],
})
export class BarberiasModule {}
