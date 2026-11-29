import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from '../database/database.module';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { AuthGuard } from './guards/auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { UsuariosRepository } from './usuarios.repository';
import { CuentasExternasRepository } from './cuentas-externas.repository';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { GoogleStrategy } from './strategies/google.strategy';

@Module({
  imports: [
    DatabaseModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000,
        limit: 100,
      },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: '7d',
        },
        verifyOptions: {
          algorithms: ['HS256'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    PasswordService,
    TokenService,
    AuthGuard,
    RolesGuard,
    UsuariosRepository,
    CuentasExternasRepository,
    AuthService,
    GoogleStrategy,
  ],
  exports: [
    PasswordService,
    TokenService,
    JwtModule,
    AuthGuard,
    RolesGuard,
    UsuariosRepository,
    CuentasExternasRepository,
    AuthService,
    GoogleStrategy,
  ],
})
export class AuthModule {}
