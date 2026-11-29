import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { ReportesRepository } from './reportes.repository';
import { ReportesService } from './reportes.service';
import { AdminReportesController } from './admin-reportes.controller';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AdminReportesController],
  providers: [ReportesRepository, ReportesService],
  exports: [ReportesRepository, ReportesService],
})
export class ReportesModule {}
