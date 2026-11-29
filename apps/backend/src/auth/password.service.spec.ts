import { describe, it, expect, beforeEach } from 'vitest';
import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let passwordService: PasswordService;

  beforeEach(() => {
    passwordService = new PasswordService();
  });

  it('should hash a password with argon2id', async () => {
    const hash = await passwordService.hashPassword('SecretPassword123');
    expect(hash).toBeDefined();
    expect(hash.startsWith('$argon2id$')).toBe(true);
  });

  it('should return true for correct password verification', async () => {
    const hash = await passwordService.hashPassword('SecretPassword123');
    const isValid = await passwordService.verifyPassword(hash, 'SecretPassword123');
    expect(isValid).toBe(true);
  });

  it('should return false for incorrect password verification', async () => {
    const hash = await passwordService.hashPassword('SecretPassword123');
    const isValid = await passwordService.verifyPassword(hash, 'WrongPassword456');
    expect(isValid).toBe(false);
  });
});
