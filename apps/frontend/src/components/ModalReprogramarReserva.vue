<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import CalendarioDisponibilidad, { type BloqueSeleccionadoEvent } from './CalendarioDisponibilidad.vue';

interface Props {
  abierto: boolean;
  reservaId: string;
  servicioId: string;
  peluqueroId?: string;
  servicioNombre: string;
  peluqueroNombre: string;
  fechaHoraActualFormateada: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'cerrar'): void;
  (e: 'reprogramada', payload: { nuevaReservaId: string }): void;
}>();

const router = useRouter();
const nuevoSlot = ref<BloqueSeleccionadoEvent | null>(null);
const nuevaFechaHoraIso = ref<string | null>(null);
const procesando = ref(false);
const errorMensaje = ref<string | null>(null);

function onSlotSeleccionado(slot: BloqueSeleccionadoEvent) {
  nuevoSlot.value = slot;
  errorMensaje.value = null;

  const partesFecha = slot.fecha.split('-').map(Number);
  const y = partesFecha[0] ?? 2026;
  const m = partesFecha[1] ?? 1;
  const d = partesFecha[2] ?? 1;

  const partesHora = slot.horaInicio.split(':').map(Number);
  const hh = partesHora[0] ?? 0;
  const mm = partesHora[1] ?? 0;

  const fechaHora = new Date(y, m - 1, d, hh, mm, 0);
  nuevaFechaHoraIso.value = fechaHora.toISOString();
}

async function confirmarReprogramacion() {
  if (procesando.value) return;
  if (!nuevaFechaHoraIso.value) {
    errorMensaje.value = 'Por favor selecciona una nueva fecha y horario disponible.';
    return;
  }

  procesando.value = true;
  errorMensaje.value = null;

  try {
    const res = await fetch(`/api/reservas/${props.reservaId}/reprogramar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fechaHoraInicio: nuevaFechaHoraIso.value,
        servicioId: props.servicioId,
        peluqueroId: props.peluqueroId || undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      if (res.status === 409 || data?.error?.code === 'HORARIO_NO_DISPONIBLE') {
        throw new Error('Ese horario se acaba de ocupar. Por favor selecciona otro bloque disponible.');
      }
      if (res.status === 400 && data?.error?.code === 'FUERA_DE_PLAZO_CANCELACION') {
        throw new Error('El plazo de 2 horas para reprogramar ha vencido. Comunícate con el local.');
      }
      throw new Error(data?.error?.message || data?.message || 'No se pudo reprogramar la cita.');
    }

    const resultado = await res.json();
    emit('reprogramada', { nuevaReservaId: resultado.id });
    emit('cerrar');

    // Redirigir a la vista de reserva o detalle
    if (resultado.id) {
      const prefix = router.currentRoute.value.path.startsWith('/b/')
        ? `/b/${router.currentRoute.value.params.slug}`
        : '';
      router.push(`${prefix}/reservas/${resultado.id}`);
    }
  } catch (err: any) {
    errorMensaje.value = err.message || 'Error al reprogramar la cita';
  } finally {
    procesando.value = false;
  }
}
</script>

<template>
  <div
    v-if="abierto"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto"
    data-testid="modal-reprogramar-reserva"
  >
    <div
      class="bg-surface-marketing border border-border-marketing/80 rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative space-y-6 text-ink-marketing my-8"
      @click.stop
    >
      <!-- Encabezado -->
      <div class="flex items-start justify-between border-b border-border-marketing/60 pb-4">
        <div class="flex items-center gap-3.5">
          <div class="w-10 h-10 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center text-accent shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h3 class="font-display text-2xl text-ink-marketing uppercase font-bold tracking-wider">
              Reprogramar Cita
            </h3>
            <p class="text-xs text-muted-marketing mt-0.5">
              {{ servicioNombre }} con {{ peluqueroNombre }}
            </p>
          </div>
        </div>

        <button
          type="button"
          @click="emit('cerrar')"
          class="text-muted-marketing hover:text-ink-marketing p-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Turno Actual vs Nuevo Turno -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div class="bg-bg-marketing/60 border border-border-marketing/40 rounded-xl p-3.5 space-y-1">
          <span class="text-muted-marketing font-semibold uppercase tracking-wider">Turno Actual:</span>
          <p class="font-bold text-ink-marketing/80 line-through">{{ fechaHoraActualFormateada }}</p>
        </div>

        <div
          class="rounded-xl p-3.5 space-y-1 border"
          :class="nuevoSlot ? 'bg-accent/10 border-accent/40 text-accent' : 'bg-bg-marketing/40 border-border-marketing/30 text-muted-marketing'"
        >
          <span class="font-semibold uppercase tracking-wider">Nuevo Turno Elegido:</span>
          <p v-if="nuevoSlot" class="font-bold text-accent text-sm" data-testid="nuevo-horario-texto">
            {{ nuevoSlot.fecha }} de {{ nuevoSlot.horaInicio }} a {{ nuevoSlot.horaFin }}
          </p>
          <p v-else class="italic">Selecciona un bloque abajo...</p>
        </div>
      </div>

      <!-- Calendario de Selección de Nuevo Horario -->
      <div class="space-y-2">
        <label class="text-xs font-bold text-muted-marketing uppercase tracking-wider">
          Selecciona tu nueva fecha y hora disponible:
        </label>
        <div class="border border-border-marketing/60 rounded-xl p-3 bg-bg-marketing/40">
          <CalendarioDisponibilidad
            :servicio-id="servicioId"
            :peluquero-id="peluqueroId"
            :bloque-seleccionado="nuevoSlot ? { horaInicio: nuevoSlot.horaInicio, horaFin: nuevoSlot.horaFin } : null"
            @select-slot="onSlotSeleccionado"
          />
        </div>
      </div>

      <!-- Alerta de Error -->
      <div
        v-if="errorMensaje"
        class="bg-rose-500/15 border border-rose-500/40 rounded-xl p-3 text-xs text-rose-200 flex items-start gap-2"
        data-testid="error-reprogramacion"
      >
        <svg class="w-4 h-4 text-rose-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>{{ errorMensaje }}</span>
      </div>

      <!-- Botones de Acción -->
      <div class="flex items-center justify-end gap-3 pt-2 border-t border-border-marketing/60">
        <button
          type="button"
          :disabled="procesando"
          @click="emit('cerrar')"
          class="px-5 py-2.5 rounded-xl text-sm font-semibold border border-border-marketing bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing transition-colors cursor-pointer"
        >
          Cancelar
        </button>

        <button
          type="button"
          :disabled="!nuevoSlot || procesando"
          @click="confirmarReprogramacion"
          class="px-6 py-2.5 rounded-xl text-sm font-semibold bg-accent hover:bg-accent/90 text-bg-marketing transition-all shadow-lg shadow-accent/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed font-bold"
          data-testid="btn-modal-confirmar-reprogramar"
        >
          <svg
            v-if="procesando"
            class="animate-spin -ml-1 mr-1.5 h-4 w-4 text-bg-marketing"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
          </svg>
          <span>{{ procesando ? 'Reprogramando...' : 'Confirmar Nueva Fecha' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
