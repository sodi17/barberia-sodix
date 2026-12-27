import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useTenantStore } from './tenant';

describe('useTenantStore (SaaS Multi-tenant)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('usa Sodix por defecto y genera rutas limpias para el tenant default', () => {
    const store = useTenantStore();
    expect(store.slug).toBe('sodix');
    expect(store.nombreCorto).toBe('SODIX');
    expect(store.tenantPath('/reservar')).toBe('/reservar');
  });

  it('carga otra barbería por slug y genera rutas prefijadas con /b/:slug', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 'b-2',
            slug: 'barberia-reyes',
            nombre: 'Barbería Reyes',
            logoUrl: null,
            colorAcento: '#22C55E',
            telefono: '999111222',
            direccion: null,
            emailContacto: 'hola@reyes.com',
            culqiPublicKey: 'pk_test_reyes',
            activa: true,
          }),
      }),
    );

    const store = useTenantStore();
    await store.cargarPorSlug('barberia-reyes');

    expect(store.slug).toBe('barberia-reyes');
    expect(store.nombre).toBe('Barbería Reyes');
    expect(store.nombreCorto).toBe('REYES');
    expect(store.culqiPublicKey).toBe('pk_test_reyes');
    expect(store.tenantPath('/reservar')).toBe('/b/barberia-reyes/reservar');
  });
});
