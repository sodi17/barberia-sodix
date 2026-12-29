<template>
  <div class="min-h-screen bg-bg-marketing text-ink-marketing font-sans flex flex-col selection:bg-accent selection:text-bg-marketing">
    <!-- Header de Marketing Unificado -->
    <AppHeader />

    <main class="flex-1">
      <!-- 1. Hero Section (Propuesta de valor + CTA principal) -->
      <section class="relative py-20 md:py-28 px-4 sm:px-6 lg:px-8 text-center max-w-4xl mx-auto flex flex-col items-center">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-accent/40 bg-surface-marketing/80 text-accent text-xs font-semibold uppercase tracking-wider mb-6">
          <Scissors class="w-3.5 h-3.5" />
          Barbería Tradicional & Estilo Moderno
        </div>

        <h1 class="font-display text-5xl sm:text-6xl md:text-7xl lg:text-8xl tracking-wider text-ink-marketing uppercase font-bold leading-none mb-6">
          CORTE DE CLASE & <span class="text-accent">ESTILO ÚNICO</span>
        </h1>

        <p class="text-muted-marketing text-lg md:text-xl max-w-2xl mb-8 leading-relaxed">
          Reserva tu cita en línea de forma rápida y sencilla. Experimenta el arte de la barbería clásica con la mejor atención personalizada.
        </p>

        <div class="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          <RouterLink
            :to="ruta('/reservar')"
            class="bg-primary hover:bg-primary-hover text-primary-foreground font-bold px-8 py-4 rounded-md text-base tracking-wide transition-all shadow-lg hover:shadow-primary/30 flex items-center justify-center gap-2"
          >
            <Calendar class="w-5 h-5" />
            RESERVAR CITA
          </RouterLink>
          <a
            href="#servicios"
            class="border border-border-marketing hover:border-accent text-ink-marketing hover:text-accent font-semibold px-8 py-4 rounded-md text-base transition-colors flex items-center justify-center"
          >
            VER SERVICIOS
          </a>
        </div>
      </section>

      <!-- Divisor Peine -->
      <DivisorPeine />

      <!-- 2. Sección de Servicios Destacados (F-02, GET /api/servicios) -->
      <section id="servicios" class="scroll-mt-24 py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div class="text-center mb-12">
          <h2 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold mb-3">
            SERVICIOS DESTACADOS
          </h2>
          <p class="text-muted-marketing text-base max-w-xl mx-auto">
            Selecciona entre nuestro catálogo de cortes, perfilado de barba y tratamientos exclusivos.
          </p>
        </div>

        <!-- Estado de carga -->
        <div v-if="cargandoServicios" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div v-for="i in 3" :key="i" class="bg-surface-marketing/50 border border-border-marketing rounded-lg p-6 animate-pulse h-48"></div>
        </div>

        <!-- Error al cargar -->
        <div v-else-if="errorServicios" class="text-center py-8 text-muted-marketing bg-surface-marketing/30 border border-border-marketing rounded-lg">
          <p>No se pudieron cargar los servicios en este momento.</p>
        </div>

        <!-- Lista de servicios -->
        <div v-else-if="serviciosDestacados.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <ServicioCard
            v-for="servicio in serviciosDestacados"
            :key="servicio.id"
            :servicio="servicio"
          />
        </div>

        <!-- Sin servicios activos -->
        <div v-else class="text-center py-8 text-muted-marketing bg-surface-marketing/30 border border-border-marketing rounded-lg">
          <p>Próximamente dispondremos de nuevos servicios destacados.</p>
        </div>
      </section>

      <!-- Divisor Peine -->
      <DivisorPeine />

      <!-- 3. Sección de Equipo (GET /api/peluqueros) -->
      <section id="equipo" class="scroll-mt-24 py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div class="text-center mb-12">
          <h2 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold mb-3">
            NUESTRO EQUIPO
          </h2>
          <p class="text-muted-marketing text-base max-w-xl mx-auto">
            Maestros barberos dedicados a brindarte la mejor experiencia y acabado impecable.
          </p>
        </div>

        <!-- Estado de Carga -->
        <div v-if="cargandoPeluqueros" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div v-for="i in 3" :key="i" class="bg-surface-marketing/50 border border-border-marketing rounded-lg p-6 animate-pulse h-56"></div>
        </div>

        <!-- Estado cuando el endpoint no existe o no trae datos -->
        <div v-else-if="peluqueros.length === 0" class="bg-surface-marketing border border-border-marketing rounded-xl p-8 text-center max-w-2xl mx-auto">
          <User class="w-12 h-12 text-accent/60 mx-auto mb-4" />
          <h3 class="text-lg font-semibold text-ink-marketing mb-2">Estilistas Profesionales</h3>
          <p class="text-muted-marketing text-sm leading-relaxed">
            Nuestro equipo se encuentra preparando sus perfiles. Todos nuestros estilistas cuentan con certificación y amplia trayectoria.
          </p>
        </div>

        <!-- Lista de peluqueros -->
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <PeluqueroCard
            v-for="peluquero in peluqueros"
            :key="peluquero.id"
            :peluquero="peluquero"
          />
        </div>
      </section>

      <!-- Divisor Peine -->
      <DivisorPeine />

      <!-- 4. Sección de Horario, Dirección y Contacto (Contenido Estático) -->
      <section id="contacto" class="scroll-mt-24 py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div class="text-center mb-12">
          <h2 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold mb-3">
            VISÍTANOS
          </h2>
          <p class="text-muted-marketing text-base max-w-xl mx-auto">
            Te esperamos en nuestro local con ambiente clásico, café de cortesía y atención de primera.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
          <!-- Horario de atención -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-8 text-center flex flex-col items-center">
            <div class="w-12 h-12 rounded-full bg-accent/10 border border-accent/30 flex items-center justify-center text-accent mb-4">
              <Clock class="w-6 h-6" />
            </div>
            <h3 class="text-lg font-semibold text-ink-marketing mb-3">Horario de Atención</h3>
            <ul class="text-sm text-muted-marketing space-y-1.5">
              <li><strong class="text-ink-marketing">Lun - Sáb:</strong> {{ INFORMACION_LOCAL.horario.semana }}</li>
              <li><strong class="text-ink-marketing">Domingos:</strong> {{ INFORMACION_LOCAL.horario.domingo }}</li>
            </ul>
          </div>

          <!-- Dirección -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-8 text-center flex flex-col items-center">
            <div class="w-12 h-12 rounded-full bg-accent/10 border border-accent/30 flex items-center justify-center text-accent mb-4">
              <MapPin class="w-6 h-6" />
            </div>
            <h3 class="text-lg font-semibold text-ink-marketing mb-3">Ubicación</h3>
            <p class="text-sm text-muted-marketing leading-relaxed">
              {{ INFORMACION_LOCAL.direccion }}
            </p>
          </div>

          <!-- Contacto -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-8 text-center flex flex-col items-center">
            <div class="w-12 h-12 rounded-full bg-accent/10 border border-accent/30 flex items-center justify-center text-accent mb-4">
              <Phone class="w-6 h-6" />
            </div>
            <h3 class="text-lg font-semibold text-ink-marketing mb-3">Contacto</h3>
            <ul class="text-sm text-muted-marketing space-y-1.5">
              <li><strong class="text-ink-marketing">Teléfono:</strong> {{ INFORMACION_LOCAL.contacto.telefono }}</li>
              <li><strong class="text-ink-marketing">Email:</strong> {{ INFORMACION_LOCAL.contacto.email }}</li>
            </ul>
          </div>
        </div>
      </section>
    </main>

    <!-- Footer de Marketing -->
    <footer class="border-t border-border-marketing py-8 pb-24 md:pb-8 bg-bg-marketing text-center text-xs text-muted-marketing">
      <div class="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-2">
          <Scissors class="w-4 h-4 text-accent" />
          <span class="font-display tracking-widest text-accent text-lg uppercase">{{ nombreBarberia }}</span>
        </div>
        <p>© 2026 {{ nombreBarberia }}. Todos los derechos reservados.</p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { Scissors, Calendar, Clock, MapPin, Phone, User } from 'lucide-vue-next';
import DivisorPeine from '../components/DivisorPeine.vue';
import AppHeader from '../components/AppHeader.vue';
import ServicioCard, { type Servicio } from '../components/ServicioCard.vue';
import PeluqueroCard from '../components/PeluqueroCard.vue';
import { useTenantStore } from '../stores/tenant';

let tenantStore: any = null;
try {
  tenantStore = useTenantStore();
} catch {
  tenantStore = null;
}

const nombreBarberia = computed(() => tenantStore?.nombre || 'Barbería Sodix');
const ruta = (path: string) => (tenantStore?.tenantPath ? tenantStore.tenantPath(path) : path);

// 4. Datos del local (dinámicos por tenant con fallback)
const INFORMACION_LOCAL = computed(() => ({
  horario: {
    semana: '9:00 AM - 8:00 PM',
    domingo: '10:00 AM - 4:00 PM',
  },
  direccion: tenantStore?.barberia?.direccion || 'Av. José Larco 456, Miraflores, Lima - Perú',
  contacto: {
    telefono: tenantStore?.barberia?.telefono || '+51 987 654 321',
    email: tenantStore?.barberia?.emailContacto || 'contacto@barberiasodix.pe',
  },
}));

// 2. Estado de Servicios Destacados (GET /api/servicios)
const serviciosDestacados = ref<Servicio[]>([]);
const cargandoServicios = ref(true);
const errorServicios = ref(false);

async function cargarServicios() {
  cargandoServicios.value = true;
  errorServicios.value = false;
  try {
    const res = await fetch('/api/servicios');
    if (!res.ok) throw new Error('Fallo al obtener servicios');
    const data = await res.json();
    // Mostrar los primeros 3-4 servicios activos
    serviciosDestacados.value = (Array.isArray(data) ? data : []).slice(0, 4);
  } catch {
    errorServicios.value = true;
  } finally {
    cargandoServicios.value = false;
  }
}

// 3. Estado de Equipo (GET /api/peluqueros - Manejo resiliente de 404 para T-030)
interface Peluquero {
  id: string;
  nombre: string;
  especialidad?: string;
}

const peluqueros = ref<Peluquero[]>([]);
const cargandoPeluqueros = ref(true);

async function cargarPeluqueros() {
  cargandoPeluqueros.value = true;
  try {
    const res = await fetch('/api/peluqueros');
    if (!res.ok) throw new Error('Endpoint no disponible aun');
    const data = await res.json();
    peluqueros.value = Array.isArray(data) ? data : [];
  } catch {
    // Si el endpoint 404 no existe aun (T-030), asigna arreglo vacio sin romper la pantalla
    peluqueros.value = [];
  } finally {
    cargandoPeluqueros.value = false;
  }
}

onMounted(() => {
  cargarServicios();
  cargarPeluqueros();
});
</script>
