<template>
  <header class="border-b border-border-marketing/60 bg-bg-marketing/95 backdrop-blur sticky top-0 z-50">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
      <!-- Logo de Marca -->
      <RouterLink to="/" @click="cerrarTodo" class="flex items-center gap-2 group">
        <Scissors class="w-7 h-7 text-accent transition-transform group-hover:rotate-45" />
        <span class="font-display text-3xl tracking-widest text-accent font-bold">{{ nombreMarca }}</span>
      </RouterLink>

      <!-- Enlaces de Navegación Desktop -->
      <nav class="hidden md:flex items-center space-x-8 text-sm font-medium">
        <RouterLink
          to="/"
          class="transition-colors hover:text-accent"
          :class="currentPath === '/' && !currentHash ? 'text-accent font-semibold' : 'text-ink-marketing'"
        >
          Inicio
        </RouterLink>

        <RouterLink
          :to="ruta('/servicios')"
          class="transition-colors hover:text-accent"
          :class="currentPath === '/servicios' ? 'text-accent font-semibold' : 'text-ink-marketing'"
        >
          Servicios
        </RouterLink>

        <RouterLink
          :to="ruta('/peluqueros')"
          class="transition-colors hover:text-accent"
          :class="currentPath === '/peluqueros' ? 'text-accent font-semibold' : 'text-ink-marketing'"
        >
          Equipo
        </RouterLink>

        <RouterLink
          :to="{ path: '/', hash: '#contacto' }"
          @click="navegarAContacto"
          class="transition-colors hover:text-accent"
          :class="currentHash === '#contacto' ? 'text-accent font-semibold' : 'text-ink-marketing'"
        >
          Contacto
        </RouterLink>
      </nav>

      <!-- Zona de Acciones de Usuario (Derecha Desktop & Tablet) -->
      <div class="flex items-center space-x-3 sm:space-x-4">
        <!-- Usuario NO Autenticado: Enlace Iniciar Sesión y Registrarse con redirect -->
        <template v-if="!estaAutenticado">
          <RouterLink
            :to="{ path: '/login', query: { redirect: currentFullPath !== '/' ? currentFullPath : undefined } }"
            class="text-sm font-medium text-ink-marketing hover:text-accent transition-colors hidden sm:block"
          >
            Iniciar Sesión
          </RouterLink>
          <RouterLink
            :to="{ path: '/registro', query: { redirect: currentFullPath !== '/' ? currentFullPath : undefined } }"
            class="text-xs sm:text-sm font-medium text-accent border border-accent/40 hover:bg-accent/10 px-3 py-1.5 rounded-md transition-colors hidden sm:block"
          >
            Registrarse
          </RouterLink>
        </template>

        <!-- Usuario AUTENTICADO: Dropdown de Nombre de Usuario -->
        <div v-else class="relative hidden sm:block" ref="dropdownRef">
          <button
            @click="toggleDropdown"
            class="flex items-center gap-2 text-sm font-semibold text-ink-marketing hover:text-accent bg-surface-marketing/80 border border-border-marketing px-3.5 py-2 rounded-md transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-accent/30"
          >
            <User class="w-4 h-4 text-accent" />
            <span class="max-w-[130px] sm:max-w-[180px] truncate">{{ primerNombre }}</span>
            <ChevronDown class="w-4 h-4 text-muted-marketing transition-transform" :class="{ 'rotate-180': menuAbierto }" />
          </button>

          <!-- Menú Desplegable (Dropdown Desktop) -->
          <div
            v-if="menuAbierto"
            class="absolute right-0 mt-2 w-52 bg-surface-marketing border border-border-marketing rounded-lg shadow-xl py-2 z-50 text-sm animate-in fade-in slide-in-from-top-2 duration-150"
          >
            <div class="px-4 py-2 border-b border-border-marketing/60 mb-1">
              <p class="text-xs text-muted-marketing font-medium">Sesión iniciada como</p>
              <p class="text-sm font-semibold text-ink-marketing truncate">{{ usuarioActual?.email }}</p>
            </div>

            <RouterLink
              :to="tenantStore.tenantPath('/perfil')"
              @click="cerrarDropdown"
              class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
            >
              <UserCheck class="w-4 h-4 text-accent" />
              <span>Mi perfil</span>
            </RouterLink>

            <RouterLink
              v-if="usuarioActual?.rol === 'PELUQUERO'"
              to="/panel/perfil"
              @click="cerrarDropdown"
              class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
              data-testid="link-header-perfil-peluquero"
            >
              <Sparkles class="w-4 h-4 text-accent" />
              <span>Mi perfil profesional</span>
            </RouterLink>

            <RouterLink
              v-if="usuarioActual?.rol === 'PELUQUERO'"
              to="/panel/agenda"
              @click="cerrarDropdown"
              class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
              data-testid="link-header-mi-agenda"
            >
              <Calendar class="w-4 h-4 text-accent" />
              <span>Mi agenda</span>
            </RouterLink>

            <RouterLink
              v-else-if="usuarioActual?.rol === 'CLIENTE'"
              :to="tenantStore.tenantPath('/mis-reservas')"
              @click="cerrarDropdown"
              class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
              data-testid="link-header-mis-reservas"
            >
              <Calendar class="w-4 h-4 text-accent" />
              <span>Mis reservas</span>
            </RouterLink>

            <template v-else-if="usuarioActual?.rol === 'ADMINISTRADOR'">
              <RouterLink
                to="/admin/calendario"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-calendario"
              >
                <Calendar class="w-4 h-4 text-accent" />
                <span>Calendario Maestro</span>
              </RouterLink>

              <RouterLink
                to="/admin/reservas"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-reservas"
              >
                <CalendarDays class="w-4 h-4 text-accent" />
                <span>Gestión Reservas</span>
              </RouterLink>

              <RouterLink
                to="/admin/reportes"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-reportes"
              >
                <BarChart3 class="w-4 h-4 text-accent" />
                <span>Reportes y Estadísticas</span>
              </RouterLink>

              <RouterLink
                to="/admin/clientes"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-clientes"
              >
                <Users class="w-4 h-4 text-accent" />
                <span>Gestión Clientes</span>
              </RouterLink>

              <RouterLink
                to="/admin/servicios"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-servicios"
              >
                <Scissors class="w-4 h-4 text-accent" />
                <span>Gestión Servicios</span>
              </RouterLink>

              <RouterLink
                to="/admin/empleados"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-empleados"
              >
                <Users class="w-4 h-4 text-accent" />
                <span>Gestión Equipo</span>
              </RouterLink>

              <RouterLink
                to="/admin/excepciones"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-excepciones"
              >
                <CalendarOff class="w-4 h-4 text-accent" />
                <span>Feriados y Cierres</span>
              </RouterLink>

              <RouterLink
                to="/admin/configuracion"
                @click="cerrarDropdown"
                class="flex items-center gap-2.5 px-4 py-2.5 text-ink-marketing hover:bg-border-marketing/40 hover:text-accent transition-colors"
                data-testid="link-header-admin-configuracion"
              >
                <Settings class="w-4 h-4 text-accent" />
                <span>Configuración</span>
              </RouterLink>
            </template>

            <div class="border-t border-border-marketing/60 my-1"></div>

            <button
              @click="handleLogout"
              class="w-full text-left flex items-center gap-2.5 px-4 py-2.5 text-danger hover:bg-danger/10 transition-colors font-medium"
            >
              <LogOut class="w-4 h-4 text-danger" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>

        <!-- Botón CTA Reservar (Siempre visible) -->
        <RouterLink
          :to="ruta('/reservar')"
          @click="cerrarTodo"
          class="bg-accent hover:bg-accent-hover text-bg-marketing font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2 sm:py-2.5 rounded-md transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 active:scale-[0.98] inline-flex items-center gap-1.5"
          data-testid="btn-cta-reservar"
        >
          <Scissors class="w-4 h-4" />
          <span>Reservar Cita</span>
        </RouterLink>

        <!-- Botón Menú Hamburguesa (Mobile < md) -->
        <button
          @click="toggleMobileMenu"
          class="md:hidden p-2 text-ink-marketing hover:text-accent focus:outline-none focus:ring-2 focus:ring-accent/30 rounded-md"
          aria-label="Abrir menú"
        >
          <Menu v-if="!mobileMenuAbierto" class="w-6 h-6" />
          <X v-else class="w-6 h-6 text-accent" />
        </button>
      </div>
    </div>

    <!-- Menú Desplegable Responsivo para Móviles (< md) -->
    <div
      v-if="mobileMenuAbierto"
      class="md:hidden border-t border-border-marketing/60 bg-bg-marketing/95 backdrop-blur px-4 pt-3 pb-6 space-y-3 animate-in fade-in slide-in-from-top-4 duration-200"
    >
      <RouterLink
        to="/"
        @click="cerrarTodo"
        class="block py-2 text-sm font-medium transition-colors hover:text-accent"
        :class="currentPath === '/' && !currentHash ? 'text-accent font-semibold' : 'text-ink-marketing'"
      >
        Inicio
      </RouterLink>

      <RouterLink
        :to="ruta('/servicios')"
        @click="cerrarTodo"
        class="block py-2 text-sm font-medium transition-colors hover:text-accent"
        :class="currentPath === '/servicios' ? 'text-accent font-semibold' : 'text-ink-marketing'"
      >
        Servicios
      </RouterLink>

      <RouterLink
        :to="ruta('/peluqueros')"
        @click="cerrarTodo"
        class="block py-2 text-sm font-medium transition-colors hover:text-accent"
        :class="currentPath === '/peluqueros' ? 'text-accent font-semibold' : 'text-ink-marketing'"
      >
        Equipo
      </RouterLink>

      <RouterLink
        :to="{ path: '/', hash: '#contacto' }"
        @click="navegarAContactoMobile"
        class="block py-2 text-sm font-medium transition-colors hover:text-accent"
        :class="currentHash === '#contacto' ? 'text-accent font-semibold' : 'text-ink-marketing'"
      >
        Contacto
      </RouterLink>

      <div class="border-t border-border-marketing/60 pt-3 space-y-2">
        <template v-if="!estaAutenticado">
          <RouterLink
            :to="{ path: '/login', query: { redirect: currentFullPath !== '/' ? currentFullPath : undefined } }"
            @click="cerrarTodo"
            class="block py-2 text-sm font-medium text-ink-marketing hover:text-accent"
          >
            Iniciar Sesión
          </RouterLink>
          <RouterLink
            :to="{ path: '/registro', query: { redirect: currentFullPath !== '/' ? currentFullPath : undefined } }"
            @click="cerrarTodo"
            class="block py-2 text-sm font-medium text-accent hover:underline"
          >
            Registrarse
          </RouterLink>
        </template>
        <template v-else>
          <div class="py-1 text-xs text-muted-marketing">
            Conectado como <span class="font-semibold text-ink-marketing">{{ usuarioActual?.email }}</span>
          </div>
          <RouterLink
            :to="tenantStore.tenantPath('/perfil')"
            @click="cerrarTodo"
            class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
          >
            <UserCheck class="w-4 h-4 text-accent" />
            <span>Mi perfil</span>
          </RouterLink>
          <RouterLink
            v-if="usuarioActual?.rol === 'PELUQUERO'"
            to="/panel/perfil"
            @click="cerrarTodo"
            class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
            data-testid="link-mobile-perfil-peluquero"
          >
            <Sparkles class="w-4 h-4 text-accent" />
            <span>Mi perfil profesional</span>
          </RouterLink>
          <RouterLink
            v-if="usuarioActual?.rol === 'PELUQUERO'"
            to="/panel/agenda"
            @click="cerrarTodo"
            class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
            data-testid="link-mobile-mi-agenda"
          >
            <Calendar class="w-4 h-4 text-accent" />
            <span>Mi agenda</span>
          </RouterLink>
          <RouterLink
            v-else-if="usuarioActual?.rol === 'CLIENTE'"
            :to="tenantStore.tenantPath('/mis-reservas')"
            @click="cerrarTodo"
            class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
            data-testid="link-mobile-mis-reservas"
          >
            <Calendar class="w-4 h-4 text-accent" />
            <span>Mis reservas</span>
          </RouterLink>
          <template v-else-if="usuarioActual?.rol === 'ADMINISTRADOR'">
            <RouterLink
              to="/admin/calendario"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-calendario"
            >
              <Calendar class="w-4 h-4 text-accent" />
              <span>Calendario Maestro</span>
            </RouterLink>
            <RouterLink
              to="/admin/reservas"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-reservas"
            >
              <CalendarDays class="w-4 h-4 text-accent" />
              <span>Gestión Reservas</span>
            </RouterLink>
            <RouterLink
              to="/admin/reportes"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-reportes"
            >
              <BarChart3 class="w-4 h-4 text-accent" />
              <span>Reportes y Estadísticas</span>
            </RouterLink>
            <RouterLink
              to="/admin/clientes"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-clientes"
            >
              <Users class="w-4 h-4 text-accent" />
              <span>Gestión Clientes</span>
            </RouterLink>
            <RouterLink
              to="/admin/servicios"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-servicios"
            >
              <Scissors class="w-4 h-4 text-accent" />
              <span>Gestión Servicios</span>
            </RouterLink>
            <RouterLink
              to="/admin/empleados"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-empleados"
            >
              <Users class="w-4 h-4 text-accent" />
              <span>Gestión Equipo</span>
            </RouterLink>
            <RouterLink
              to="/admin/excepciones"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-excepciones"
            >
              <CalendarOff class="w-4 h-4 text-accent" />
              <span>Feriados y Cierres</span>
            </RouterLink>
            <RouterLink
              to="/admin/configuracion"
              @click="cerrarTodo"
              class="flex items-center gap-2 py-2 text-ink-marketing hover:text-accent"
              data-testid="link-mobile-admin-configuracion"
            >
              <Settings class="w-4 h-4 text-accent" />
              <span>Configuración</span>
            </RouterLink>
          </template>
          <button
            @click="handleLogout"
            class="flex items-center gap-2 py-2 text-danger font-medium w-full text-left"
          >
            <LogOut class="w-4 h-4 text-danger" />
            <span>Cerrar sesión</span>
          </button>
        </template>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import {
  Scissors,
  User,
  ChevronDown,
  Calendar,
  CalendarDays,
  CalendarOff,
  UserCheck,
  LogOut,
  Menu,
  X,
  Sparkles,
  Users,
  BarChart3,
  Settings,
} from 'lucide-vue-next';
import { useAuthStore } from '../stores/auth';
import { useTenantStore } from '../stores/tenant';

const rawRoute = useRoute();
const rawRouter = useRouter();

const currentPath = computed(() => rawRoute?.path || '/');
const currentFullPath = computed(() => rawRoute?.fullPath || '/');
const currentHash = computed(() => rawRoute?.hash || '');

let authStore: any = null;
try {
  authStore = useAuthStore();
} catch {
  authStore = { isAuthenticated: false, user: null, logout: async () => {} };
}

let tenantStore: any = null;
try {
  tenantStore = useTenantStore();
} catch {
  tenantStore = { nombreCorto: 'SODIX' };
}

const nombreMarca = computed(() => tenantStore?.nombreCorto || 'SODIX');
const ruta = (path: string) => (tenantStore?.tenantPath ? tenantStore.tenantPath(path) : path);

const estaAutenticado = computed(() => Boolean(authStore?.isAuthenticated));
const usuarioActual = computed(() => authStore?.user || null);

const menuAbierto = ref(false);
const mobileMenuAbierto = ref(false);
const dropdownRef = ref<HTMLElement | null>(null);

const primerNombre = computed(() => {
  if (!usuarioActual.value?.nombre) return 'Mi Cuenta';
  return usuarioActual.value.nombre.split(' ')[0];
});

function toggleDropdown() {
  menuAbierto.value = !menuAbierto.value;
}

function cerrarDropdown() {
  menuAbierto.value = false;
}

function toggleMobileMenu() {
  mobileMenuAbierto.value = !mobileMenuAbierto.value;
}

function cerrarTodo() {
  menuAbierto.value = false;
  mobileMenuAbierto.value = false;
}

function navegarAContacto(e: Event) {
  if (currentPath.value === '/') {
    const el = document.querySelector('#contacto');
    if (el) {
      e.preventDefault();
      const headerHeight = 80;
      const paddingBuffer = 24;
      const elementPosition = el.getBoundingClientRect().top + window.pageYOffset;
      const offsetPosition = Math.max(0, elementPosition - headerHeight - paddingBuffer);
      window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
    }
  }
}

function navegarAContactoMobile(e: Event) {
  navegarAContacto(e);
  cerrarTodo();
}

async function handleLogout() {
  cerrarTodo();
  if (authStore?.logout) {
    await authStore.logout();
  }

  if (rawRoute?.meta?.requiresAuth && rawRouter?.push) {
    rawRouter.push('/login');
  }
}

function handleClickOutside(event: MouseEvent) {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    cerrarDropdown();
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
});
</script>
