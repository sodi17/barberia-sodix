import { Module, forwardRef } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { HorariosModule } from '../horarios/horarios.module';
import { AuthModule } from '../auth/auth.module';
import { ConfiguracionModule } from '../configuracion/configuracion.module';
import { PaymentsModule } from '../payments/payments.module';
import { EmailModule } from '../email/email.module';
import { BarberiasModule } from '../barberias/barberias.module';
import { ReservasController } from './reservas.controller';
import { ReservasRepository } from './reservas.repository';
import { ReservasService } from './reservas.service';
import { AdminCalendarioController } from './admin-calendario.controller';
import { AdminCalendarioService } from './admin-calendario.service';
import { AdminCalendarioRepository } from './admin-calendario.repository';
import { AdminReservasController } from './admin-reservas.controller';
import { AdminReservasService } from './admin-reservas.service';
import { AdminReservasRepository } from './admin-reservas.repository';

@Module({
  imports: [
    DatabaseModule,
    HorariosModule,
    AuthModule,
    ConfiguracionModule,
    forwardRef(() => PaymentsModule),
    EmailModule,
    forwardRef(() => BarberiasModule),
  ],
  controllers: [
    ReservasController,
    AdminCalendarioController,
    AdminReservasController,
  ],
  providers: [
    ReservasRepository,
    ReservasService,
    AdminCalendarioRepository,
    AdminCalendarioService,
    AdminReservasRepository,
    AdminReservasService,
  ],
  exports: [
    ReservasRepository,
    ReservasService,
    AdminCalendarioRepository,
    AdminCalendarioService,
    AdminReservasRepository,
    AdminReservasService,
  ],
})
export class ReservasModule {}
