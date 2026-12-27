import { Module, forwardRef } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { ReservasModule } from '../reservas/reservas.module';
import { ConfiguracionModule } from '../configuracion/configuracion.module';
import { EmailModule } from '../email/email.module';
import { BarberiasModule } from '../barberias/barberias.module';
import { CulqiConfigProvider, CULQI_CONFIG } from './culqi.provider';
import { CulqiGatewayService } from './culqi.gateway';
import { PAYMENT_GATEWAY } from './payment-gateway.interface';
import { PagosRepository } from './pagos.repository';
import { PagosService } from './pagos.service';
import { PagosController } from './pagos.controller';
import { WebhooksController } from './webhooks.controller';
import { CulqiSignatureGuard } from './guards/culqi-signature.guard';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    forwardRef(() => ReservasModule),
    ConfiguracionModule,
    EmailModule,
    forwardRef(() => BarberiasModule),
  ],
  controllers: [PagosController, WebhooksController],
  providers: [
    CulqiConfigProvider,
    CulqiGatewayService,
    {
      provide: PAYMENT_GATEWAY,
      useExisting: CulqiGatewayService,
    },
    PagosRepository,
    PagosService,
    CulqiSignatureGuard,
  ],
  exports: [
    CulqiConfigProvider,
    CULQI_CONFIG,
    CulqiGatewayService,
    PAYMENT_GATEWAY,
    PagosRepository,
    PagosService,
    CulqiSignatureGuard,
  ],
})
export class PaymentsModule {}
