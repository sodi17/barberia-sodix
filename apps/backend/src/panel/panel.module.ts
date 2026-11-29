import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { PanelController } from './panel.controller';
import { PanelService } from './panel.service';
import { PanelRepository } from './panel.repository';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [PanelController],
  providers: [PanelService, PanelRepository],
  exports: [PanelService, PanelRepository],
})
export class PanelModule {}
