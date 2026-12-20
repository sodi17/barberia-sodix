import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { CajaRepository } from './caja.repository';
import { CajaService } from './caja.service';
import { AdminCajaController } from './admin-caja.controller';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AdminCajaController],
  providers: [CajaRepository, CajaService],
  exports: [CajaRepository, CajaService],
})
export class CajaModule {}
