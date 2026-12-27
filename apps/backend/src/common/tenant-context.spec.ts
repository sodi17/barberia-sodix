import { describe, it, expect } from 'vitest';
import {
  getCurrentBarberiaId,
  getCurrentBarberiaSlug,
  runWithTenant,
} from './tenant-context';

describe('tenant-context (AsyncLocalStorage)', () => {
  it('retorna undefined fuera de un contexto de tenant', () => {
    expect(getCurrentBarberiaId()).toBeUndefined();
    expect(getCurrentBarberiaSlug()).toBeUndefined();
  });

  it('aisla barberiaId y slug entre ejecuciones concurrentes', async () => {
    const [resA, resB] = await Promise.all([
      runWithTenant({ barberiaId: 'id-sodix', slug: 'sodix' }, async () => {
        await new Promise((r) => setTimeout(r, 10));
        return { id: getCurrentBarberiaId(), slug: getCurrentBarberiaSlug() };
      }),
      runWithTenant({ barberiaId: 'id-reyes', slug: 'barberia-reyes' }, async () => {
        await new Promise((r) => setTimeout(r, 5));
        return { id: getCurrentBarberiaId(), slug: getCurrentBarberiaSlug() };
      }),
    ]);

    expect(resA).toEqual({ id: 'id-sodix', slug: 'sodix' });
    expect(resB).toEqual({ id: 'id-reyes', slug: 'barberia-reyes' });
  });
});
