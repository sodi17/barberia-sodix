import { AsyncLocalStorage } from 'async_hooks';

export interface TenantStoreData {
  barberiaId: string;
  slug: string;
}

export const tenantStorage = new AsyncLocalStorage<TenantStoreData>();

export function getTenantContext(): TenantStoreData | undefined {
  return tenantStorage.getStore();
}

export function getCurrentBarberiaId(): string | undefined {
  return tenantStorage.getStore()?.barberiaId;
}

export function getCurrentBarberiaSlug(): string | undefined {
  return tenantStorage.getStore()?.slug;
}

export function runWithTenant<T>(data: TenantStoreData, fn: () => T): T {
  return tenantStorage.run(data, fn);
}
