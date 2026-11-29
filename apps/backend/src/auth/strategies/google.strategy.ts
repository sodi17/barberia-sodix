import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile, VerifyCallback } from 'passport-google-oauth20';

export interface GoogleUserPayload {
  googleId: string;
  email: string;
  emailVerified: boolean;
  nombre: string;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    super({
      clientID: configService.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: configService.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: configService.getOrThrow<string>('GOOGLE_CALLBACK_URL'),
      scope: ['email', 'profile'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<any> {
    const emailObj = profile.emails?.[0];
    const email = emailObj?.value || '';
    const emailVerified =
      (emailObj as any)?.verified ?? (profile._json as any)?.email_verified ?? false;

    const nombre =
      profile.displayName ||
      [profile.name?.givenName, profile.name?.familyName].filter(Boolean).join(' ') ||
      'Usuario Google';

    const payload: GoogleUserPayload = {
      googleId: profile.id,
      email,
      emailVerified: Boolean(emailVerified),
      nombre,
    };

    done(null, payload);
    return payload;
  }
}
