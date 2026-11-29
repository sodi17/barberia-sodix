<template>
  <div class="bg-surface-operational border border-border-operational rounded-xl p-4 sm:p-6 shadow-sm">
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
      
      <!-- Columna Izquierda: Selector de Calendario Mensual -->
      <div class="lg:col-span-5 space-y-4">
        <div class="flex items-center justify-between mb-2">
          <h3 class="font-display font-semibold text-lg text-ink-operational capitalize" data-testid="mes-anio-label">
            {{ nombreMesAnio }}
          </h3>
          <div class="flex items-center gap-1">
            <button
              type="button"
              @click="mesAnterior"
              :disabled="!puedeRetrocederMes"
              class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-border-operational text-ink-operational hover:bg-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
              aria-label="Mes anterior"
              data-testid="btn-mes-anterior"
            >
              <ChevronLeft class="w-5 h-5" />
            </button>
            <button
              type="button"
              @click="mesSiguiente"
              :disabled="!puedeAvanzarMes"
              class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-border-operational text-ink-operational hover:bg-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
              aria-label="Mes siguiente"
              data-testid="btn-mes-siguiente"
            >
              <ChevronRight class="w-5 h-5" />
            </button>
          </div>
        </div>

        <!-- Días de la semana -->
        <div class="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-operational mb-1">
          <span v-for="dia in diasSemanaLabels" :key="dia">{{ dia }}</span>
        </div>

        <!-- Grilla de Días del Mes -->
        <div class="grid grid-cols-7 gap-1" data-testid="grilla-dias">
          <div
            v-for="(celda, idx) in celdasMes"
            :key="idx"
            class="aspect-square flex items-center justify-center p-0.5"
          >
            <button
              v-if="celda.dia"
              type="button"
              :disabled="celda.deshabilitado"
              @click="seleccionarFecha(celda.fechaStr)"
              :data-date="celda.fechaStr"
              :class="[
                'w-full h-full min-h-[44px] min-w-[44px] rounded-lg text-sm font-medium flex flex-col items-center justify-center transition-all',
                celda.esSeleccionada
                  ? 'bg-accent text-white font-bold shadow-sm'
                  : celda.deshabilitado
                    ? 'text-neutral-300 cursor-not-allowed opacity-40'
                    : 'text-ink-operational hover:bg-accent/15 hover:border-accent border border-transparent',
                celda.esHoy && !celda.esSeleccionada ? 'border-accent/40 font-bold text-accent' : '',
              ]"
            >
              <span>{{ celda.dia }}</span>
            </button>
          </div>
        </div>

        <div class="flex items-center gap-4 text-xs text-muted-operational pt-2 border-t border-border-operational">
          <span class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full bg-accent inline-block"></span> Seleccionado
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full border border-accent inline-block"></span> Hoy
          </span>
        </div>
      </div>

      <!-- Columna Derecha: Bloques de Horarios Disponibles -->
      <div class="lg:col-span-7 space-y-6">
        <div>
          <h4 class="font-display font-semibold text-lg text-ink-operational mb-1">
            Horarios Disponibles
          </h4>
          <p class="text-sm text-muted-operational capitalize" data-testid="fecha-seleccionada-label">
            {{ fechaSeleccionadaFormateada }}
          </p>
        </div>

        <!-- Estado: Cargando -->
        <div v-if="cargando" data-testid="loading-state" class="space-y-4">
          <div class="h-4 w-28 bg-neutral-200 animate-pulse rounded"></div>
          <div class="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            <div v-for="i in 8" :key="i" class="h-10 bg-neutral-100 border border-border-operational rounded-lg animate-pulse"></div>
          </div>
        </div>

        <!-- Estado: Error -->
        <div v-else-if="error" data-testid="error-state" class="p-4 bg-danger/10 border border-danger/20 rounded-lg text-sm text-danger flex items-center gap-2">
          <AlertCircle class="w-4 h-4 flex-shrink-0" />
          <span>{{ error }}</span>
        </div>

        <!-- Estado: Sin horarios disponibles -->
        <div v-else-if="bloques.length === 0" data-testid="empty-state" class="p-8 text-center bg-bg-operational border border-border-operational rounded-xl space-y-2">
          <Clock class="w-8 h-8 text-muted-operational mx-auto opacity-60" />
          <p class="text-ink-operational font-medium text-sm">No hay horarios disponibles para esta fecha.</p>
          <p class="text-xs text-muted-operational">Por favor, selecciona otro día en el calendario.</p>
        </div>

        <!-- Estado: Lista de Horarios (Agrupados en Mañana y Tarde) -->
        <div v-else data-testid="slots-container" class="space-y-6">
          <!-- Turno Mañana (antes de las 13:00) -->
          <div v-if="bloquesManana.length > 0" class="space-y-2.5">
            <h5 class="text-xs font-semibold text-muted-operational uppercase tracking-wider flex items-center gap-1.5">
              <Sun class="w-3.5 h-3.5 text-accent" /> Mañana
            </h5>
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              <button
                v-for="bloque in bloquesManana"
                :key="bloque.horaInicio"
                type="button"
                :data-testid="`slot-${bloque.horaInicio}`"
                @click="seleccionarBloque(bloque)"
                :class="[
                  'min-h-[44px] flex items-center justify-center py-2 px-3 rounded-lg text-sm font-medium border text-center transition-all',
                  esBloqueSeleccionado(bloque)
                    ? 'bg-accent text-white border-accent shadow-sm font-semibold'
                    : 'bg-surface-operational text-ink-operational border-border-operational hover:border-accent hover:bg-accent/10',
                ]"
              >
                {{ bloque.horaInicio }}
              </button>
            </div>
          </div>

          <!-- Turno Tarde (13:00 en adelante) -->
          <div v-if="bloquesTarde.length > 0" class="space-y-2.5">
            <h5 class="text-xs font-semibold text-muted-operational uppercase tracking-wider flex items-center gap-1.5">
              <Moon class="w-3.5 h-3.5 text-accent" /> Tarde
            </h5>
            <div class="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              <button
                v-for="bloque in bloquesTarde"
                :key="bloque.horaInicio"
                type="button"
                :data-testid="`slot-${bloque.horaInicio}`"
                @click="seleccionarBloque(bloque)"
                :class="[
                  'min-h-[44px] flex items-center justify-center py-2 px-3 rounded-lg text-sm font-medium border text-center transition-all',
                  esBloqueSeleccionado(bloque)
                    ? 'bg-accent text-white border-accent shadow-sm font-semibold'
                    : 'bg-surface-operational text-ink-operational border-border-operational hover:border-accent hover:bg-accent/10',
                ]"
              >
                {{ bloque.horaInicio }}
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { ChevronLeft, ChevronRight, Sun, Moon, Clock, AlertCircle } from 'lucide-vue-next';

export interface BloqueDisponibilidad {
  horaInicio: string;
  horaFin: string;
  peluquerosDisponibles: string[];
}

export interface BloqueSeleccionadoEvent {
  fecha: string;
  horaInicio: string;
  horaFin: string;
  peluqueroId: string | null;
  peluquerosDisponibles: string[];
}

const props = withDefaults(
  defineProps<{
    servicioId: string;
    peluqueroId?: string | null;
    modelValue?: string; // Fecha en formato YYYY-MM-DD
    bloqueSeleccionado?: { horaInicio: string; horaFin: string } | null;
    horizonteMaximoDias?: number;
  }>(),
  {
    peluqueroId: null,
    modelValue: '',
    bloqueSeleccionado: null,
    horizonteMaximoDias: 60,
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', fecha: string): void;
  (e: 'select-slot', slot: BloqueSeleccionadoEvent): void;
}>();

const diasSemanaLabels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

// Estado de fecha actual para el calendario
const hoyDate = new Date();
hoyDate.setHours(0, 0, 0, 0);

const fechaActualVisual = ref(new Date(hoyDate.getFullYear(), hoyDate.getMonth(), 1));
const fechaSeleccionada = ref<string>(props.modelValue || formatearFecha(hoyDate));

const cargando = ref(false);
const error = ref<string | null>(null);
const bloques = ref<BloqueDisponibilidad[]>([]);

function formatearFecha(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const nombreMesAnio = computed(() => {
  return fechaActualVisual.value.toLocaleDateString('es-PE', {
    month: 'long',
    year: 'numeric',
  });
});

const fechaSeleccionadaFormateada = computed(() => {
  if (!fechaSeleccionada.value) return '';
  const partes = fechaSeleccionada.value.split('-').map(Number);
  const y = partes[0] ?? 2026;
  const m = partes[1] ?? 1;
  const d = partes[2] ?? 1;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
});

const puedeRetrocederMes = computed(() => {
  const mesActual = hoyDate.getMonth();
  const anioActual = hoyDate.getFullYear();
  return (
    fechaActualVisual.value.getFullYear() > anioActual ||
    (fechaActualVisual.value.getFullYear() === anioActual && fechaActualVisual.value.getMonth() > mesActual)
  );
});

const puedeAvanzarMes = computed(() => {
  const maxDate = new Date(hoyDate);
  maxDate.setDate(maxDate.getDate() + props.horizonteMaximoDias);
  const mesMax = maxDate.getMonth();
  const anioMax = maxDate.getFullYear();

  return (
    fechaActualVisual.value.getFullYear() < anioMax ||
    (fechaActualVisual.value.getFullYear() === anioMax && fechaActualVisual.value.getMonth() < mesMax)
  );
});

function mesAnterior() {
  if (!puedeRetrocederMes.value) return;
  fechaActualVisual.value = new Date(
    fechaActualVisual.value.getFullYear(),
    fechaActualVisual.value.getMonth() - 1,
    1,
  );
}

function mesSiguiente() {
  if (!puedeAvanzarMes.value) return;
  fechaActualVisual.value = new Date(
    fechaActualVisual.value.getFullYear(),
    fechaActualVisual.value.getMonth() + 1,
    1,
  );
}

const celdasMes = computed(() => {
  const year = fechaActualVisual.value.getFullYear();
  const month = fechaActualVisual.value.getMonth();

  const primerDiaMes = new Date(year, month, 1).getDay(); // 0 (Dom) a 6 (Sáb)
  const totalDiasMes = new Date(year, month + 1, 0).getDate();

  const maxFechaPermitida = new Date(hoyDate);
  maxFechaPermitida.setDate(maxFechaPermitida.getDate() + props.horizonteMaximoDias);

  const celdas = [];

  // Espacios en blanco para el inicio de la semana
  for (let i = 0; i < primerDiaMes; i++) {
    celdas.push({ dia: null, fechaStr: '', deshabilitado: true, esSeleccionada: false, esHoy: false });
  }

  // Días del mes
  for (let dia = 1; dia <= totalDiasMes; dia++) {
    const fechaObj = new Date(year, month, dia);
    fechaObj.setHours(0, 0, 0, 0);
    const fechaStr = formatearFecha(fechaObj);

    const esPasada = fechaObj.getTime() < hoyDate.getTime();
    const esFuturoLejano = fechaObj.getTime() > maxFechaPermitida.getTime();
    const deshabilitado = esPasada || esFuturoLejano;

    celdas.push({
      dia,
      fechaStr,
      deshabilitado,
      esSeleccionada: fechaStr === fechaSeleccionada.value,
      esHoy: fechaStr === formatearFecha(hoyDate),
    });
  }

  return celdas;
});

function seleccionarFecha(fechaStr: string) {
  if (!fechaStr) return;
  fechaSeleccionada.value = fechaStr;
  emit('update:modelValue', fechaStr);
  cargarDisponibilidad();
}

async function cargarDisponibilidad() {
  if (!props.servicioId || !fechaSeleccionada.value) return;

  cargando.value = true;
  error.value = null;

  try {
    const query = new URLSearchParams({
      servicioId: props.servicioId,
      fecha: fechaSeleccionada.value,
    });

    if (props.peluqueroId) {
      query.append('peluqueroId', props.peluqueroId);
    }

    const res = await fetch(`/api/disponibilidad?${query.toString()}`);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.message || data?.error?.message || 'Error al cargar los horarios disponibles.');
    }

    const data = await res.json();
    bloques.value = data.bloques || [];
  } catch (err: any) {
    error.value = err.message || 'Error al consultar disponibilidad.';
    bloques.value = [];
  } finally {
    cargando.value = false;
  }
}

const bloquesManana = computed(() => {
  return bloques.value.filter((b) => {
    const h = Number(b.horaInicio.split(':')[0] ?? 0);
    return h < 13;
  });
});

const bloquesTarde = computed(() => {
  return bloques.value.filter((b) => {
    const h = Number(b.horaInicio.split(':')[0] ?? 0);
    return h >= 13;
  });
});

function esBloqueSeleccionado(bloque: BloqueDisponibilidad): boolean {
  return props.bloqueSeleccionado?.horaInicio === bloque.horaInicio;
}

function seleccionarBloque(bloque: BloqueDisponibilidad) {
  emit('select-slot', {
    fecha: fechaSeleccionada.value,
    horaInicio: bloque.horaInicio,
    horaFin: bloque.horaFin,
    peluqueroId: props.peluqueroId || (bloque.peluquerosDisponibles[0] ?? null),
    peluquerosDisponibles: bloque.peluquerosDisponibles,
  });
}

watch(
  () => [props.servicioId, props.peluqueroId],
  () => {
    cargarDisponibilidad();
  },
);

onMounted(() => {
  cargarDisponibilidad();
});
</script>
