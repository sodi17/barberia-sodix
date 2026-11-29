<template>
  <span
    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide border transition-colors select-none"
    :class="config.classes"
    :data-testid="`badge-estado-${estado.toLowerCase()}`"
  >
    <span v-if="config.dot" class="w-1.5 h-1.5 rounded-full shrink-0" :class="config.dotClass"></span>
    <span>{{ config.label }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

export type EstadoReserva =
  | 'PENDIENTE_PAGO'
  | 'CONFIRMADA'
  | 'COMPLETADA'
  | 'CANCELADA'
  | 'NO_SHOW';

const props = defineProps<{
  estado: EstadoReserva | string;
}>();

const config = computed(() => {
  switch (props.estado) {
    case 'CONFIRMADA':
      return {
        label: 'Confirmada',
        classes: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        dot: true,
        dotClass: 'bg-emerald-400 animate-pulse',
      };
    case 'PENDIENTE_PAGO':
      return {
        label: 'Pendiente de pago',
        classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        dot: true,
        dotClass: 'bg-amber-400',
      };
    case 'COMPLETADA':
      return {
        label: 'Completada',
        classes: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
        dot: true,
        dotClass: 'bg-zinc-400',
      };
    case 'CANCELADA':
      return {
        label: 'Cancelada',
        classes: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
        dot: true,
        dotClass: 'bg-rose-400',
      };
    case 'NO_SHOW':
      return {
        label: 'No asistió',
        classes: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
        dot: true,
        dotClass: 'bg-rose-400',
      };
    default:
      return {
        label: props.estado,
        classes: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
        dot: false,
        dotClass: '',
      };
  }
});
</script>
