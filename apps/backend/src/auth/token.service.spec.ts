import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthModule } from './auth.module';
import { TokenService } from './token.service';

describe('TokenService', () => {
  let tokenService: TokenService;
  let jwtService: JwtService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: [
            path.resolve(__dirname, '../../../../.env'),
            path.resolve(__dirname, '../../.env'),
            '.env',
          ],
        }),
        AuthModule,
      ],
    }).compile();

    tokenService = module.get<TokenService>(TokenService);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('should sign a token with HS256 algorithm and valid payload', async () => {
    const payload = { sub: 'usr-123', email: 'test@example.com', rol: 'CLIENTE' };
    const token = await tokenService.signToken(payload);
    expect(token).toBeDefined();

    const decoded = jwtService.decode(token, { complete: true });
    expect(decoded?.header.alg).toBe('HS256');
    expect(decoded?.payload.sub).toBe('usr-123');
  });

  it('should verify a valid token', async () => {
    const payload = { sub: 'usr-123', email: 'test@example.com', rol: 'CLIENTE' };
    const token = await tokenService.signToken(payload);
    const verified = await tokenService.verifyToken<typeof payload>(token);
    expect(verified.sub).toBe('usr-123');
    expect(verified.email).toBe('test@example.com');
  });

  it('should reject a tampered token signature', async () => {
    const payload = { sub: 'usr-123', email: 'test@example.com', rol: 'CLIENTE' };
    const token = await tokenService.signToken(payload);
    const tampered = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');

    await expect(tokenService.verifyToken(tampered)).rejects.toThrow();
  });
});
