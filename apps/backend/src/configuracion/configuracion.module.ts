import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { ConfiguracionRepository } from './configuracion.repository';
import { ConfiguracionService } from './configuracion.service';
import { AdminConfiguracionController } from './admin-configuracion.controller';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AdminConfiguracionController],
  providers: [ConfiguracionRepository, ConfiguracionService],
  exports: [ConfiguracionRepository, ConfiguracionService],
})
export class ConfiguracionModule {}
