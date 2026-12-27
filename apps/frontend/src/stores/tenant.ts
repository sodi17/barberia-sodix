import { defineStore } from 'pinia';
import type { BarberiaPublicaDto } from '@barberia-sodix/shared';

export interface TenantState {
  barberia: BarberiaPublicaDto | null;
  cargando: boolean;
  error: string | null;
  ultimoSlugCargado: string | null;
}

const DEFAULT_TENANT: BarberiaPublicaDto = {
  id: '',
  slug: 'sodix',
  nombre: 'Barbería Sodix',
  logoUrl: null,
  colorAcento: '#C8A252',
  telefono: null,
  direccion: null,
  emailContacto: null,
  culqiPublicKey: null,
  activa: true,
};

export const useTenantStore = defineStore('tenant', {
  state: (): TenantState => ({
    barberia: { ...DEFAULT_TENANT },
    cargando: false,
    error: null,
    ultimoSlugCargado: null,
  }),

  getters: {
    slug: (state) => state.barberia?.slug || 'sodix',
    nombre: (state) => state.barberia?.nombre || 'Barbería Sodix',
    nombreCorto: (state) => {
      const n = state.barberia?.nombre || 'SODIX';
      return n.replace(/^barber[ií]a\s+/i, '').trim().toUpperCase() || n.toUpperCase();
    },
    logoUrl: (state) => state.barberia?.logoUrl || null,
    colorAcento: (state) => state.barberia?.colorAcento || '#C8A252',
    culqiPublicKey: (state) =>
      state.barberia?.culqiPublicKey || import.meta.env.VITE_CULQI_PUBLIC_KEY || '',
    tenantPath: (state) => (subpath: string) => {
      const slug = state.barberia?.slug || 'sodix';
      const clean = subpath.startsWith('/') ? subpath : `/${subpath}`;
      if (slug === 'sodix') return clean;
      return `/b/${slug}${clean === '/' ? '' : clean}`;
    },
  },

  actions: {
    async cargarPorSlug(slug: string) {
      const normalized = slug.trim().toLowerCase() || 'sodix';
      if (this.ultimoSlugCargado === normalized && this.barberia?.id) {
        return this.barberia;
      }

      this.cargando = true;
      this.error = null;

      try {
        const res = await fetch(`/api/b/${encodeURIComponent(normalized)}`);
        if (!res.ok) {
          throw new Error('Barbería no encontrada o inactiva.');
        }
        const data: BarberiaPublicaDto = await res.json();
        this.barberia = data;
        this.ultimoSlugCargado = normalized;

        if (typeof document !== 'undefined') {
          if (data.colorAcento) {
            document.documentElement.style.setProperty('--color-accent', data.colorAcento);
          }
          document.title = data.nombre;
        }

        return data;
      } catch (err: any) {
        this.error = err?.message || 'No se pudo cargar la barbería.';
        return null;
      } finally {
        this.cargando = false;
      }
    },
  },
});
