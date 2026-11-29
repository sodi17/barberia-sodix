import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { AdminClientesController } from './admin-clientes.controller';
import { AdminClientesService } from './admin-clientes.service';
import { AdminClientesRepository } from './admin-clientes.repository';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AdminClientesController],
  providers: [AdminClientesService, AdminClientesRepository],
  exports: [AdminClientesService, AdminClientesRepository],
})
export class ClientesModule {}
