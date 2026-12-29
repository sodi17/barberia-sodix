<template>
  <div
    @click="irAReservar"
    class="bg-surface-marketing border border-border-marketing rounded-lg p-6 flex flex-col justify-between shadow-md transition-all duration-300 hover:border-accent/60 hover:shadow-lg group cursor-pointer"
  >
    <div>
      <div class="flex items-start justify-between gap-4 mb-2">
        <h3 class="text-xl font-semibold text-ink-marketing group-hover:text-accent transition-colors">
          {{ servicio.nombre }}
        </h3>
        <span class="text-xl font-bold text-accent whitespace-nowrap">
          S/. {{ servicio.precio }}
        </span>
      </div>

      <p class="text-muted-marketing text-sm line-clamp-3 mb-4 leading-relaxed">
        {{ servicio.descripcion || 'Servicio profesional de barbería con atención personalizada.' }}
      </p>
    </div>

    <div class="pt-4 border-t border-border-marketing/50 flex items-center justify-between text-xs text-muted-marketing">
      <div class="flex items-center gap-1.5">
        <Clock class="w-4 h-4 text-accent" />
        <span>{{ servicio.duracion_minutos }} min</span>
      </div>
      <span class="text-accent/80 font-medium group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
        Reservar →
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { Clock } from 'lucide-vue-next';
import { useReservaWizardStore } from '../stores/reservaWizard';
import { useTenantStore } from '../stores/tenant';

export interface Servicio {
  id: string;
  nombre: string;
  descripcion: string | null;
  duracion_minutos: number;
  precio: string;
  activo?: boolean;
}

const props = defineProps<{
  servicio: Servicio;
}>();

const router = useRouter();
const wizardStore = useReservaWizardStore();
const tenantStore = useTenantStore();

function irAReservar() {
  wizardStore.seleccionarServicio({
    id: props.servicio.id,
    nombre: props.servicio.nombre,
    descripcion: props.servicio.descripcion || undefined,
    duracionMinutos: props.servicio.duracion_minutos,
    precio: Number(props.servicio.precio),
    activo: props.servicio.activo ?? true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  router.push(tenantStore.tenantPath('/reservar'));
}
</script>
