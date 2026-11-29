import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { applySecurity } from './common/security.config';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');
  const configService = app.get(ConfigService);

  // Hardening de Seguridad (Fase 14 — T-082 y T-083)
  applySecurity(app, configService);

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.use(cookieParser());
  app.enableShutdownHooks();

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  const googleCallback = configService.get<string>('GOOGLE_CALLBACK_URL');
  const frontendUrl = configService.get<string>('FRONTEND_URL');
  logger.log(`Servidor Backend activo en puerto: ${port}`);
  logger.log(`Configuración activa: FRONTEND_URL=${frontendUrl}`);
  logger.log(`Configuración activa: GOOGLE_CALLBACK_URL=${googleCallback}`);
}

bootstrap().catch((err: unknown) => {
  console.error('Error al iniciar la aplicación:', err);
  process.exit(1);
});
