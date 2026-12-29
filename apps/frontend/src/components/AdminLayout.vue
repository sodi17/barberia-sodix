<template>
  <div class="min-h-screen bg-bg-marketing text-ink-marketing font-sans flex flex-col lg:flex-row selection:bg-accent selection:text-bg-marketing">
    <!-- Header Móvil del Administrador (< lg) -->
    <header class="lg:hidden sticky top-0 z-40 bg-surface-marketing/95 backdrop-blur border-b border-border-marketing px-4 h-16 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <!-- Botón Hamburguesa Drawer -->
        <button
          type="button"
          @click="drawerAbierto = true"
          class="p-2 -ml-2 text-ink-marketing hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl cursor-pointer"
          aria-label="Abrir menú de navegación de administración"
          data-testid="btn-abrir-drawer-admin"
        >
          <Menu class="w-6 h-6" />
        </button>

        <RouterLink to="/admin/calendario" class="flex items-center gap-2">
          <Scissors class="w-5 h-5 text-accent" />
          <span class="font-display text-2xl tracking-widest text-accent font-bold">{{ nombreMarca }}</span>
          <span class="text-[10px] uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded bg-accent/15 text-accent border border-accent/30 ml-1">
            Admin
          </span>
        </RouterLink>
      </div>

      <div class="flex items-center gap-2">
        <span class="text-xs text-muted-marketing truncate max-w-[120px] font-medium hidden sm:inline">
          {{ primerNombre }}
        </span>
        <button
          type="button"
          @click="cerrarSesion"
          class="p-2 text-rose-400 hover:text-rose-300 rounded-xl hover:bg-rose-500/10 cursor-pointer"
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
        >
          <LogOut class="w-4 h-4" />
        </button>
      </div>
    </header>

    <!-- Overlay Backdrop del Drawer Móvil (< lg) -->
    <transition
      enter-active-class="transition-opacity duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="drawerAbierto"
        class="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 lg:hidden"
        @click="drawerAbierto = false"
        data-testid="backdrop-drawer-admin"
      ></div>
    </transition>

    <!-- Drawer Móvil Deslizable (< lg) y Sidebar Fija Desktop (lg:) -->
    <aside
      class="fixed inset-y-0 left-0 z-50 w-72 bg-surface-marketing border-r border-border-marketing flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 lg:static lg:w-64 lg:min-h-screen shrink-0"
      :class="drawerAbierto ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'"
      data-testid="sidebar-admin"
      aria-label="Navegación del Administrador"
    >
      <!-- Cabecera de la Barra Lateral -->
      <div class="h-20 px-6 flex items-center justify-between border-b border-border-marketing/80">
        <RouterLink :to="rutaSitioWeb" class="flex items-center gap-2 group" @click="cerrarDrawer">
          <Scissors class="w-6 h-6 text-accent transition-transform group-hover:rotate-45" />
          <span class="font-display text-2xl tracking-widest text-accent font-bold">{{ nombreMarca }}</span>
          <span class="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-accent/20 text-accent border border-accent/30">
            PANEL
          </span>
        </RouterLink>

        <!-- Botón cerrar drawer en móviles -->
        <button
          type="button"
          @click="drawerAbierto = false"
          class="lg:hidden p-1.5 text-muted-marketing hover:text-ink-marketing rounded-lg cursor-pointer"
          aria-label="Cerrar menú lateral"
          data-testid="btn-cerrar-drawer-admin"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Perfil rápido de Administrador -->
      <div class="px-5 py-4 border-b border-border-marketing/60 bg-bg-marketing/40 flex items-center gap-3">
        <div class="w-9 h-9 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center font-bold font-display text-accent text-sm shrink-0">
          {{ inicialesAdmin }}
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-bold text-ink-marketing truncate">{{ usuarioActual?.nombre || 'Administrador' }}</p>
          <p class="text-[10px] text-muted-marketing truncate font-mono">{{ usuarioActual?.email }}</p>
        </div>
      </div>

      <!-- Lista de Enlaces de Navegación -->
      <nav class="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Secciones administrativas">
        <RouterLink
          v-for="enlace in enlacesAdmin"
          :key="enlace.path"
          :to="enlace.path"
          @click="cerrarDrawer"
          class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group min-h-[44px]"
          :class="esRutaActiva(enlace.path)
            ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20 font-bold'
            : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
          :data-testid="`nav-link-${enlace.id}`"
        >
          <component
            :is="enlace.icono"
            class="w-4 h-4 shrink-0 transition-colors"
            :class="esRutaActiva(enlace.path) ? 'text-bg-marketing' : 'text-accent group-hover:text-accent-hover'"
          />
          <span>{{ enlace.titulo }}</span>
        </RouterLink>

        <!-- Grupo desplegable: Configuración -->
        <div class="pt-1">
          <button
            type="button"
            @click="configAbierta = !configAbierta"
            class="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group min-h-[44px] cursor-pointer"
            :class="algunaConfigActiva
              ? 'bg-white/5 text-ink-marketing font-bold'
              : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
            data-testid="nav-group-configuracion"
          >
            <span class="flex items-center gap-3">
              <Settings class="w-4 h-4 shrink-0 text-accent group-hover:text-accent-hover" />
              <span>Configuración</span>
            </span>
            <ChevronDown
              class="w-4 h-4 shrink-0 transition-transform duration-200"
              :class="configAbierta ? 'rotate-180 text-accent' : 'text-muted-marketing'"
            />
          </button>

          <div v-show="configAbierta" class="mt-1 ml-3 pl-3 border-l border-border-marketing/60 space-y-1">
            <RouterLink
              v-for="sub in enlacesConfiguracion"
              :key="sub.path"
              :to="sub.path"
              @click="cerrarDrawer"
              class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all group min-h-[40px]"
              :class="esRutaActiva(sub.path)
                ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20 font-bold'
                : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
              :data-testid="`nav-link-${sub.id}`"
            >
              <component
                :is="sub.icono"
                class="w-3.5 h-3.5 shrink-0 transition-colors"
                :class="esRutaActiva(sub.path) ? 'text-bg-marketing' : 'text-accent group-hover:text-accent-hover'"
              />
              <span>{{ sub.titulo }}</span>
            </RouterLink>
          </div>
        </div>
      </nav>

      <!-- Pie de Sidebar: Ir a la Web Pública y Cerrar Sesión -->
      <div class="p-3 border-t border-border-marketing/80 space-y-1 bg-bg-marketing/30">
        <RouterLink
          :to="rutaSitioWeb"
          class="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors min-h-[44px]"
          @click="cerrarDrawer"
        >
          <ExternalLink class="w-4 h-4 text-accent" />
          <span>Ver Sitio Web</span>
        </RouterLink>

        <button
          type="button"
          @click="cerrarSesion"
          class="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer min-h-[44px] font-semibold"
          data-testid="btn-sidebar-logout"
        >
          <LogOut class="w-4 h-4 text-rose-400" />
          <span>Cerrar Sesión</span>
        </button>
      </div>
    </aside>

    <!-- Contenedor Principal de la Vista Administrativa -->
    <main class="flex-1 flex flex-col min-w-0 overflow-y-auto">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useTenantStore } from '../stores/tenant';
import {
  Menu,
  X,
  Scissors,
  Calendar,
  CalendarDays,
  BarChart3,
  Users,
  CalendarOff,
  Settings,
  LogOut,
  ExternalLink,
  ShieldCheck,
  Wallet,
  Store,
  Building2,
  ChevronDown,
} from 'lucide-vue-next';

let route: any;
try {
  route = useRoute();
} catch {
  route = { path: '' };
}

let router: any;
try {
  router = useRouter();
} catch {
  router = { push: () => {} };
}

let authStore: any;
try {
  authStore = useAuthStore();
} catch {
  authStore = { user: null, logout: async () => {} };
}

let tenantStore: any;
try {
  tenantStore = useTenantStore();
} catch {
  tenantStore = { nombreCorto: 'SODIX' };
}

const nombreMarca = computed(() => tenantStore?.nombreCorto || 'SODIX');
const rutaSitioWeb = computed(() =>
  tenantStore?.tenantPath ? tenantStore.tenantPath('/') : '/',
);

const drawerAbierto = ref(false);

const cerrarDrawer = () => {
  drawerAbierto.value = false;
};

// Cerrar drawer con tecla Escape
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && drawerAbierto.value) {
    drawerAbierto.value = false;
  }
};

async function sincronizarBarberiaAdmin() {
  if (!authStore?.user || typeof fetch !== 'function') return;
  const userBarberiaId = authStore.user.barberiaId;
  if (userBarberiaId && tenantStore?.barberia?.id === userBarberiaId) return;
  try {
    const res = await fetch('/api/admin/barberia');
    if (res.ok) {
      const data = await res.json();
      if (data && data.id && tenantStore) {
        tenantStore.barberia = data;
        tenantStore.ultimoSlugCargado = data.slug;
        if (typeof document !== 'undefined') {
          if (data.colorAcento) {
            document.documentElement.style.setProperty('--color-accent', data.colorAcento);
          }
          document.title = data.nombre;
        }
      }
    }
  } catch {
    // Silencioso si se renderiza en pruebas sin backend
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
  void sincronizarBarberiaAdmin();
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown);
});

const usuarioActual = computed(() => authStore.user);
const primerNombre = computed(() => {
  const nombre = usuarioActual.value?.nombre?.trim();
  if (!nombre) return 'Admin';
  return nombre.split(/\s+/)[0] || 'Admin';
});

const inicialesAdmin = computed(() => {
  const nombre = usuarioActual.value?.nombre?.trim();
  if (!nombre) return 'A';
  const partes = nombre.split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
});

const enlacesAdmin = computed(() => {
  const items = [
    { id: 'calendario', path: '/admin/calendario', titulo: 'Calendario Maestro', icono: Calendar },
    { id: 'reservas', path: '/admin/reservas', titulo: 'Gestión Reservas', icono: CalendarDays },
    { id: 'servicios', path: '/admin/servicios', titulo: 'Servicios', icono: Scissors },
    { id: 'empleados', path: '/admin/empleados', titulo: 'Equipo de Barberos', icono: ShieldCheck },
    { id: 'clientes', path: '/admin/clientes', titulo: 'Clientes', icono: Users },
    { id: 'caja', path: '/admin/caja', titulo: 'Caja Diaria', icono: Wallet },
    { id: 'reportes', path: '/admin/reportes', titulo: 'Reportes y Métricas', icono: BarChart3 },
  ];
  if (authStore.user?.rol === 'SUPER_ADMIN') {
    items.unshift({ id: 'superadmin', path: '/superadmin', titulo: 'Panel SaaS', icono: Building2 });
  }
  return items;
});

const enlacesConfiguracion = [
  { id: 'barberia', path: '/admin/barberia', titulo: 'Mi Barbería y Pagos', icono: Store },
  { id: 'configuracion', path: '/admin/configuracion', titulo: 'Reglas y Comisiones', icono: Settings },
  { id: 'excepciones', path: '/admin/excepciones', titulo: 'Feriados y Cierres', icono: CalendarOff },
];

const esRutaActiva = (path: string) => {
  const currentPath = route?.path || '';
  return currentPath === path || currentPath.startsWith(`${path}/`);
};

const algunaConfigActiva = computed(() =>
  enlacesConfiguracion.some((sub) => esRutaActiva(sub.path)),
);
const configAbierta = ref(algunaConfigActiva.value);

const cerrarSesion = async () => {
  cerrarDrawer();
  await authStore.logout();
  router.push('/login');
};
</script>
