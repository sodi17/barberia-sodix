<template>
  <div
    @click="irAReservarConPeluquero"
    class="bg-surface-marketing border border-border-marketing rounded-xl p-6 text-center flex flex-col items-center justify-between shadow-md transition-all duration-300 hover:border-accent/60 hover:shadow-lg group cursor-pointer"
  >
    <div class="flex flex-col items-center w-full">
      <!-- Avatar / Foto -->
      <div class="w-24 h-24 rounded-full bg-border-marketing/60 border border-accent/30 flex items-center justify-center overflow-hidden mb-4 shadow-inner group-hover:border-accent/80 transition-colors">
        <img
          v-if="peluquero.foto_url"
          :src="peluquero.foto_url"
          :alt="peluquero.nombre"
          class="w-full h-full object-cover"
        />
        <User v-else class="w-12 h-12 text-accent/80" />
      </div>

      <!-- Nombre -->
      <h3 class="text-xl font-semibold text-ink-marketing group-hover:text-accent transition-colors">
        {{ peluquero.nombre }}
      </h3>

      <!-- Especialidad (Fallback: Estilista profesional) -->
      <p class="text-sm font-medium text-accent mt-1 mb-3">
        {{ peluquero.especialidad || 'Estilista profesional' }}
      </p>

      <!-- Bio / Reseña -->
      <p v-if="peluquero.bio" class="text-xs text-muted-marketing leading-relaxed line-clamp-3">
        {{ peluquero.bio }}
      </p>
    </div>

    <div class="mt-4 pt-4 border-t border-border-marketing/50 w-full flex items-center justify-center text-xs font-semibold text-accent/80 group-hover:text-accent group-hover:translate-x-0.5 transition-all gap-1">
      <span>Reservar con {{ peluquero.nombre.split(' ')[0] }} →</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { User } from 'lucide-vue-next';
import { useReservaWizardStore } from '../stores/reservaWizard';
import { useTenantStore } from '../stores/tenant';

export interface Peluquero {
  id: string;
  nombre: string;
  especialidad?: string | null;
  bio?: string | null;
  foto_url?: string | null;
}

const props = defineProps<{
  peluquero: Peluquero;
}>();

const router = useRouter();
const wizardStore = useReservaWizardStore();
const tenantStore = useTenantStore();

function irAReservarConPeluquero() {
  wizardStore.seleccionarPeluquero({
    id: props.peluquero.id,
    nombre: props.peluquero.nombre,
    especialidad: props.peluquero.especialidad || undefined,
    fotoUrl: props.peluquero.foto_url || undefined,
  });
  router.push(tenantStore.tenantPath('/reservar'));
}
</script>
