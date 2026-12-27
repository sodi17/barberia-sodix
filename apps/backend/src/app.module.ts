import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import * as path from 'path';
import { TenantMiddleware } from './common/tenant.middleware';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { ConfiguracionModule } from './configuracion/configuracion.module';
import { DatabaseModule } from './database/database.module';
import { EmpleadosModule } from './empleados/empleados.module';
import { HorariosModule } from './horarios/horarios.module';
import { PaymentsModule } from './payments/payments.module';
import { PerfilModule } from './perfil/perfil.module';
import { ReportesModule } from './reportes/reportes.module';
import { ReservasModule } from './reservas/reservas.module';
import { ServiciosModule } from './servicios/servicios.module';
import { PanelModule } from './panel/panel.module';
import { ClientesModule } from './clientes/clientes.module';
import { EmailModule } from './email/email.module';
import { CajaModule } from './caja/caja.module';
import { BarberiasModule } from './barberias/barberias.module';

const envFile = process.env.ENV_FILE;

function getEnvFilePaths(): string[] {
  const rootDir = path.resolve(__dirname, '../../..');
  const cwd = process.cwd();

  if (envFile) {
    return [
      path.resolve(rootDir, envFile),
      path.resolve(cwd, envFile),
      path.resolve(cwd, '../../', envFile),
      envFile,
      `../../${envFile}`,
      path.resolve(rootDir, '.env'),
      path.resolve(cwd, '.env'),
      '.env',
      '../../.env',
    ];
  }

  return [
    path.resolve(rootDir, '.env'),
    path.resolve(cwd, '.env'),
    '.env',
    '../../.env',
  ];
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: getEnvFilePaths(),
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000,
        limit: 100,
      },
    ]),
    DatabaseModule,
    AuthModule,
    PerfilModule,
    PaymentsModule,
    ReservasModule,
    ServiciosModule,
    EmpleadosModule,
    HorariosModule,
    ReportesModule,
    ConfiguracionModule,
    PanelModule,
    ClientesModule,
    EmailModule,
    CajaModule,
    BarberiasModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
