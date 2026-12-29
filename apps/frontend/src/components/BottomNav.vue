<template>
  <nav
    v-if="debeMostrarse"
    class="fixed bottom-0 left-0 right-0 z-40 bg-bg-marketing/95 backdrop-blur border-t border-border-marketing/80 md:hidden safe-area-pb"
    data-testid="bottom-nav-mobile"
    aria-label="Navegación principal inferior"
  >
    <div class="grid grid-cols-5 h-16 max-w-lg mx-auto px-1 items-center">
      <!-- 1. Inicio -->
      <RouterLink
        :to="tenantStore.tenantPath('/')"
        class="flex flex-col items-center justify-center min-h-[44px] min-w-[44px] py-1 transition-colors text-center group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded-lg"
        :class="esRutaActiva('/') ? 'text-accent font-semibold' : 'text-muted-marketing hover:text-ink-marketing'"
        data-testid="bottom-nav-inicio"
        aria-label="Ir a Inicio"
      >
        <Home class="w-5 h-5 mb-0.5 transition-transform group-active:scale-90" />
        <span class="text-[10px] tracking-tight">Inicio</span>
      </RouterLink>

      <!-- 2. Servicios -->
      <RouterLink
        :to="tenantStore.tenantPath('/servicios')"
        class="flex flex-col items-center justify-center min-h-[44px] min-w-[44px] py-1 transition-colors text-center group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded-lg"
        :class="esRutaActiva('/servicios') ? 'text-accent font-semibold' : 'text-muted-marketing hover:text-ink-marketing'"
        data-testid="bottom-nav-servicios"
        aria-label="Ver Servicios"
      >
        <Scissors class="w-5 h-5 mb-0.5 transition-transform group-active:scale-90" />
        <span class="text-[10px] tracking-tight">Servicios</span>
      </RouterLink>

      <!-- 3. Reservar (Botón Central Destacado) -->
      <RouterLink
        :to="tenantStore.tenantPath('/reservar')"
        class="flex flex-col items-center justify-center -mt-4 group focus-visible:outline-none rounded-full"
        data-testid="bottom-nav-reservar"
        aria-label="Reservar Cita"
      >
        <div
          class="w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform group-active:scale-95 border border-accent/40"
          :class="esRutaActiva('/reservar') ? 'bg-accent text-bg-marketing shadow-accent/30 ring-2 ring-accent' : 'bg-accent hover:bg-accent-hover text-bg-marketing shadow-accent/20'"
        >
          <CalendarPlus class="w-6 h-6 stroke-[2.5]" />
        </div>
        <span
          class="text-[10px] mt-1 font-semibold tracking-tight"
          :class="esRutaActiva('/reservar') ? 'text-accent' : 'text-ink-marketing'"
        >
          Reservar
        </span>
      </RouterLink>

      <!-- 4. Mis Reservas (o Login si no autenticado) -->
      <RouterLink
        :to="rutaMisReservas"
        class="flex flex-col items-center justify-center min-h-[44px] min-w-[44px] py-1 transition-colors text-center group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded-lg"
        :class="esRutaActiva('/mis-reservas') ? 'text-accent font-semibold' : 'text-muted-marketing hover:text-ink-marketing'"
        data-testid="bottom-nav-mis-reservas"
        aria-label="Mis Reservas"
      >
        <Calendar class="w-5 h-5 mb-0.5 transition-transform group-active:scale-90" />
        <span class="text-[10px] tracking-tight">Citas</span>
      </RouterLink>

      <!-- 5. Perfil (o Login si no autenticado) -->
      <RouterLink
        :to="rutaPerfil"
        class="flex flex-col items-center justify-center min-h-[44px] min-w-[44px] py-1 transition-colors text-center group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded-lg"
        :class="esRutaPerfilActiva ? 'text-accent font-semibold' : 'text-muted-marketing hover:text-ink-marketing'"
        data-testid="bottom-nav-perfil"
        aria-label="Mi Perfil"
      >
        <User class="w-5 h-5 mb-0.5 transition-transform group-active:scale-90" />
        <span class="text-[10px] tracking-tight">Perfil</span>
      </RouterLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useTenantStore } from '../stores/tenant';
import {
  Home,
  Scissors,
  CalendarPlus,
  Calendar,
  User,
} from 'lucide-vue-next';

const route = useRoute();
const authStore = useAuthStore();
const tenantStore = useTenantStore();

// No mostrar BottomNav en rutas administrativas o del peluquero
const debeMostrarse = computed(() => {
  const path = route.path || '';
  if (path.startsWith('/admin')) return false;
  if (path.startsWith('/panel')) return false;
  return true;
});

const esRutaActiva = (path: string) => {
  const tenantPath = tenantStore.tenantPath(path);
  if (path === '/') return route.path === '/' || route.path === tenantPath;
  return route.path.startsWith(path) || route.path.startsWith(tenantPath);
};

const esRutaPerfilActiva = computed(() => {
  return (
    route.path === '/perfil' ||
    route.path.endsWith('/perfil') ||
    route.path === '/login' ||
    route.path === '/registro'
  );
});

const rutaMisReservas = computed(() => {
  const destino = tenantStore.tenantPath('/mis-reservas');
  if (authStore.isAuthenticated) {
    return destino;
  }
  return { path: '/login', query: { redirect: destino } };
});

const rutaPerfil = computed(() => {
  if (authStore.isAuthenticated) {
    if (authStore.user?.rol === 'ADMINISTRADOR' || authStore.user?.rol === 'SUPER_ADMIN') {
      return '/admin/calendario';
    }
    if (authStore.user?.rol === 'PELUQUERO') return '/panel/agenda';
    return tenantStore.tenantPath('/perfil');
  }
  return { path: '/login', query: { redirect: tenantStore.tenantPath('/perfil') } };
});
</script>

<style scoped>
.safe-area-pb {
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
</style>
