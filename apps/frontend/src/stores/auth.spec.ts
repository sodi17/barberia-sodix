import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAuthStore } from './auth';

vi.mock('../lib/api', () => ({
  apiFetch: vi.fn(),
  ApiError: class ApiError extends Error {},
}));

import { apiFetch } from '../lib/api';

describe('Pinia authStore Unit Tests', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('should initialize with user = null and initialized = false', () => {
    const store = useAuthStore();
    expect(store.user).toBeNull();
    expect(store.isAuthenticated).toBe(false);
    expect(store.initialized).toBe(false);
  });

  it('should fetch profile and populate user session on fetchPerfil success', async () => {
    const store = useAuthStore();
    const mockUser = {
      id: 'usr-google-1',
      nombre: 'Jose Luis',
      email: 'sotodiaz17@gmail.com',
      telefono: null,
      rol: 'CLIENTE' as const,
    };

    (apiFetch as any).mockResolvedValue(mockUser);

    const result = await store.fetchPerfil();

    expect(apiFetch).toHaveBeenCalledWith('/perfil');
    expect(result).toEqual(mockUser);
    expect(store.user).toEqual(mockUser);
    expect(store.isAuthenticated).toBe(true);
    expect(store.initialized).toBe(true);
  });

  it('should mark initialized = true and set user = null if fetchPerfil fails (unauthenticated)', async () => {
    const store = useAuthStore();
    (apiFetch as any).mockRejectedValue(new Error('Unauthenticated'));

    const result = await store.fetchPerfil();

    expect(result).toBeNull();
    expect(store.user).toBeNull();
    expect(store.isAuthenticated).toBe(false);
    expect(store.initialized).toBe(true);
  });
});
