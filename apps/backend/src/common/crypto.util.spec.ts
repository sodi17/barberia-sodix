import { describe, it, expect } from 'vitest';
import { encryptSecret, decryptSecret } from './crypto.util';

describe('crypto.util (AES-256-GCM)', () => {
  it('cifra y descifra un secreto correctamente', () => {
    const secreto = 'sk_live_barberia_reyes_123456789';
    const cifrado = encryptSecret(secreto);

    expect(cifrado).not.toContain(secreto);
    expect(cifrado.split(':')).toHaveLength(3);
    expect(decryptSecret(cifrado)).toBe(secreto);
  });

  it('genera IV distintos en cada cifrado', () => {
    const a = encryptSecret('mismo-valor');
    const b = encryptSecret('mismo-valor');
    expect(a).not.toBe(b);
    expect(decryptSecret(a)).toBe('mismo-valor');
    expect(decryptSecret(b)).toBe('mismo-valor');
  });

  it('lanza error si el formato cifrado es inválido', () => {
    expect(() => decryptSecret('no-valido')).toThrow();
  });
});
