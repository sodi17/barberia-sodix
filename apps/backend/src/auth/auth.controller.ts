import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UseGuards, UsePipes } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard as PassportAuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { guestAuthSchema, loginSchema, registerSchema } from '@barberia-sodix/shared';
import type { GuestAuthInput, LoginInput, RegisterInput } from '@barberia-sodix/shared';
import { AuthService } from './auth.service';
import { AuthGuard } from './guards/auth.guard';
import { CustomThrottlerGuard } from '../common/guards/custom-throttler.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AUTH_COOKIE_NAME, COOKIE_OPTIONS } from './constants';
import type { GoogleUserPayload } from './strategies/google.strategy';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Post('registro')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CustomThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 3600000 } })
  @UsePipes(new ZodValidationPipe(registerSchema))
  registrar(@Body() dto: RegisterInput) {
    return this.authService.registrar(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CustomThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @UsePipes(new ZodValidationPipe(loginSchema))
  login(@Body() dto: LoginInput, @Res({ passthrough: true }) res: Response) {
    return this.authService.login(dto, res);
  }

  @Post('invitado')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CustomThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UsePipes(new ZodValidationPipe(guestAuthSchema))
  ingresarComoInvitado(
    @Body() dto: GuestAuthInput,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.authService.ingresarComoInvitado(dto, res);
  }

  @Get('google')
  @UseGuards(PassportAuthGuard('google'))
  async googleAuth() {
    // Passport redirige automaticamente a Google
  }

  @Get('google/callback')
  @UseGuards(PassportAuthGuard('google'))
  async googleAuthCallback(@Req() req: Request, @Res() res: Response) {
    const googlePayload = req.user as GoogleUserPayload;
    const { token } = await this.authService.loginConGoogle(googlePayload);

    res.cookie(AUTH_COOKIE_NAME, token, COOKIE_OPTIONS);

    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ||
      (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173');

    const stateRedirect = (req?.query?.state as string) || '';
    const targetPath =
      stateRedirect && stateRedirect.startsWith('/') && !stateRedirect.startsWith('//')
        ? stateRedirect
        : '/';

    return res.redirect(`${frontendUrl}${targetPath}`);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  logout(@Res({ passthrough: true }) res: Response) {
    return this.authService.logout(res);
  }
}
