<template>
  <div class="min-h-screen bg-bg-marketing text-ink-marketing font-sans flex flex-col selection:bg-accent selection:text-bg-marketing">
    <!-- Header de Marketing Unificado -->
    <AppHeader />

    <main class="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full">
      <!-- Encabezado de la página de catálogo -->
      <div class="text-center max-w-3xl mx-auto mb-12">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-accent/40 bg-surface-marketing/80 text-accent text-xs font-semibold uppercase tracking-wider mb-4">
          Catálogo Completo
        </div>
        <h1 class="font-display text-5xl sm:text-6xl text-accent tracking-wider uppercase font-bold mb-4">
          CATÁLOGO DE SERVICIOS
        </h1>
        <p class="text-muted-marketing text-base sm:text-lg leading-relaxed">
          Explora nuestra selección completa de servicios. Todos nuestros cortes y tratamientos incluyen asesoría de estilo y acabados profesionales.
        </p>
      </div>

      <!-- Divisor Peine -->
      <DivisorPeine />

      <!-- Estado de Carga -->
      <div v-if="cargando" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 my-8">
        <div v-for="i in 6" :key="i" class="bg-surface-marketing/50 border border-border-marketing rounded-lg p-6 animate-pulse h-48"></div>
      </div>

      <!-- Estado de Error -->
      <div v-else-if="error" class="text-center py-12 bg-surface-marketing/30 border border-border-marketing rounded-xl my-8">
        <p class="text-muted-marketing text-base mb-4">No se pudo cargar el catálogo de servicios en este momento.</p>
        <button
          @click="cargarServicios"
          class="bg-primary hover:bg-primary-hover text-primary-foreground font-semibold px-6 py-2.5 rounded-md text-sm transition-colors"
        >
          Reintentar
        </button>
      </div>

      <!-- Lista completa de servicios (TODOS los servicios activos) -->
      <div v-else-if="servicios.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 my-8">
        <ServicioCard
          v-for="servicio in servicios"
          :key="servicio.id"
          :servicio="servicio"
        />
      </div>

      <!-- Catálogo Vacío -->
      <div v-else class="text-center py-12 bg-surface-marketing/30 border border-border-marketing rounded-xl my-8 text-muted-marketing">
        <p>No hay servicios activos disponibles en este momento.</p>
      </div>

      <!-- Call to Action Banner -->
      <div class="mt-16 bg-surface-marketing border border-border-marketing/80 rounded-2xl p-8 md:p-12 text-center relative overflow-hidden">
        <div class="relative z-10 max-w-2xl mx-auto">
          <h2 class="font-display text-3xl sm:text-4xl text-ink-marketing tracking-wider uppercase font-bold mb-3">
            ¿LISTO PARA TU PRÓXIMO CAMBIO DE LOOK?
          </h2>
          <p class="text-muted-marketing text-sm sm:text-base mb-6">
            Elige tu servicio favorito y agenda tu cita en menos de 2 minutos.
          </p>
          <RouterLink
            :to="ruta('/reservar')"
            class="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground font-bold px-8 py-3.5 rounded-md text-base transition-all shadow-lg hover:shadow-primary/30"
          >
            <Scissors class="w-5 h-5" />
            RESERVAR AHORA
          </RouterLink>
        </div>
      </div>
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
import { Scissors } from 'lucide-vue-next';
import DivisorPeine from '../components/DivisorPeine.vue';
import AppHeader from '../components/AppHeader.vue';
import ServicioCard, { type Servicio } from '../components/ServicioCard.vue';
import { useTenantStore } from '../stores/tenant';

let tenantStore: any = null;
try {
  tenantStore = useTenantStore();
} catch {
  tenantStore = null;
}
const nombreBarberia = computed(() => tenantStore?.nombre || 'Barbería Sodix');
const ruta = (path: string) => (tenantStore?.tenantPath ? tenantStore.tenantPath(path) : path);

const servicios = ref<Servicio[]>([]);
const cargando = ref(true);
const error = ref(false);

async function cargarServicios() {
  cargando.value = true;
  error.value = false;
  try {
    const res = await fetch('/api/servicios');
    if (!res.ok) throw new Error('Fallo al obtener el catálogo de servicios');
    const data = await res.json();
    // Muestra TODOS los servicios activos devueltos por la API (sin slice ni truncar)
    servicios.value = Array.isArray(data) ? data : [];
  } catch {
    error.value = true;
  } finally {
    cargando.value = false;
  }
}

onMounted(() => {
  cargarServicios();
});
</script>
