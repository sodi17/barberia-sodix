<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  Calendar,
  CalendarDays,
  TrendingUp,
  Percent,
  AlertTriangle,
  Coins,
  Scissors,
  Users,
  RefreshCw,
  BarChart3,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import type {
  AdminReportesResponse,
  AgrupacionPeriodo,
  ComisionesBarberosResponse,
} from '@barberia-sodix/shared';

const cargando = ref(false);
const error = ref<string | null>(null);
const reportes = ref<AdminReportesResponse | null>(null);
const comisiones = ref<ComisionesBarberosResponse | null>(null);

// Filtros de fecha y agrupación
const agrupacion = ref<AgrupacionPeriodo>('dia');
const fechaDesde = ref('');
const fechaHasta = ref('');
const filtroRapidoActivo = ref<'hoy' | '7dias' | 'esteMes' | 'mesAnterior' | 'personalizado'>('esteMes');
const mostrarTablaCitas = ref(false);
const tooltipBarra = ref<{
  visible: boolean;
  x: number;
  y: number;
  periodo: string;
  total: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
  noShow: number;
} | null>(null);

function formatearFecha(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function aplicarFiltroRapido(tipo: 'hoy' | '7dias' | 'esteMes' | 'mesAnterior') {
  filtroRapidoActivo.value = tipo;
  const hoy = new Date();

  if (tipo === 'hoy') {
    fechaDesde.value = formatearFecha(hoy);
    fechaHasta.value = formatearFecha(hoy);
  } else if (tipo === '7dias') {
    const hace7 = new Date();
    hace7.setDate(hoy.getDate() - 6);
    fechaDesde.value = formatearFecha(hace7);
    fechaHasta.value = formatearFecha(hoy);
  } else if (tipo === 'esteMes') {
    const primerDia = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const ultimoDia = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    fechaDesde.value = formatearFecha(primerDia);
    fechaHasta.value = formatearFecha(ultimoDia);
  } else if (tipo === 'mesAnterior') {
    const primerDia = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    const ultimoDia = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
    fechaDesde.value = formatearFecha(primerDia);
    fechaHasta.value = formatearFecha(ultimoDia);
  }

  cargarReportes();
}

async function cargarReportes() {
  if (!fechaDesde.value || !fechaHasta.value) return;

  cargando.value = true;
  error.value = null;

  try {
    const params = new URLSearchParams({
      desde: fechaDesde.value,
      hasta: fechaHasta.value,
      agrupacion: agrupacion.value,
    });

    const [res, resComisiones] = await Promise.all([
      fetch(`/api/admin/reportes?${params.toString()}`, {
        credentials: 'include',
      }),
      fetch(`/api/admin/reportes/comisiones?desde=${encodeURIComponent(fechaDesde.value)}&hasta=${encodeURIComponent(fechaHasta.value)}`, {
        credentials: 'include',
      }).catch(() => null),
    ]);

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Error al cargar los reportes de administración');
    }

    reportes.value = await res.json();
    if (resComisiones && resComisiones.ok) {
      const comData = await resComisiones.json().catch(() => null);
      comisiones.value = comData?.reglaAplicada ? comData : null;
    } else {
      comisiones.value = null;
    }
  } catch (err: any) {
    error.value = err.message || 'Ocurrió un error inesperado al consultar los reportes';
  } finally {
    cargando.value = false;
  }
}

function cambiarAgrupacion(nueva: AgrupacionPeriodo) {
  agrupacion.value = nueva;
  cargarReportes();
}

function handleFechaManual() {
  filtroRapidoActivo.value = 'personalizado';
  cargarReportes();
}

// Altura máxima para gráficos SVG de barras
const maxCitasPeriodo = computed(() => {
  if (!reportes.value?.citasPorPeriodo.citas.length) return 10;
  const max = Math.max(...reportes.value.citasPorPeriodo.citas.map((c) => c.total));
  return max > 0 ? max : 10;
});

function colorNoShowBadge(tasa: number): string {
  if (tasa <= 5) return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
  if (tasa <= 15) return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30';
  return 'bg-danger/10 text-danger border-danger/30';
}

function colorOcupacionBar(tasa: number): string {
  if (tasa >= 75) return 'bg-emerald-500';
  if (tasa >= 40) return 'bg-accent';
  return 'bg-amber-500';
}

onMounted(() => {
  aplicarFiltroRapido('esteMes');
});
</script>

<template>
  <AdminLayout>
    <div class="max-w-7xl mx-auto space-y-8 py-8 px-4 sm:px-6 lg:px-8">
      <!-- Encabezado de Página -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="flex items-center gap-2.5">
            <div class="p-2 rounded-lg bg-accent/10 border border-accent/20 text-accent">
              <BarChart3 class="w-6 h-6" />
            </div>
            <div>
              <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-ink-marketing font-serif" data-testid="reportes-title">
                Reportes y Estadísticas
              </h1>
              <p class="text-sm text-muted-marketing">
                Análisis de rendimiento, demanda de servicios, ocupación del equipo y asistencia.
              </p>
            </div>
          </div>
        </div>

        <!-- Botón de recarga -->
        <div class="flex items-center gap-2">
          <button
            @click="cargarReportes"
            :disabled="cargando"
            class="flex items-center gap-2 px-4 py-2 bg-surface-marketing border border-border-marketing hover:border-accent text-sm font-semibold rounded-lg shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-50"
            data-testid="btn-recargar-reportes"
          >
            <RefreshCw class="w-4 h-4 text-accent" :class="{ 'animate-spin': cargando }" />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      <!-- Barra de Filtros y Rango de Fechas -->
      <div class="bg-surface-marketing border border-border-marketing rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <!-- Filtros Rápidos -->
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing mr-1">Rango:</span>
            <button
              @click="aplicarFiltroRapido('hoy')"
              class="px-3 py-1.5 text-xs font-medium rounded-lg transition-all border"
              :class="filtroRapidoActivo === 'hoy' ? 'bg-accent text-white border-accent shadow-sm' : 'bg-surface-marketing border-border-marketing text-muted-marketing hover:text-ink-marketing'"
            >
              Hoy
            </button>
            <button
              @click="aplicarFiltroRapido('7dias')"
              class="px-3 py-1.5 text-xs font-medium rounded-lg transition-all border"
              :class="filtroRapidoActivo === '7dias' ? 'bg-accent text-white border-accent shadow-sm' : 'bg-surface-marketing border-border-marketing text-muted-marketing hover:text-ink-marketing'"
            >
              Últimos 7 días
            </button>
            <button
              @click="aplicarFiltroRapido('esteMes')"
              class="px-3 py-1.5 text-xs font-medium rounded-lg transition-all border"
              :class="filtroRapidoActivo === 'esteMes' ? 'bg-accent text-white border-accent shadow-sm' : 'bg-surface-marketing border-border-marketing text-muted-marketing hover:text-ink-marketing'"
            >
              Este Mes
            </button>
            <button
              @click="aplicarFiltroRapido('mesAnterior')"
              class="px-3 py-1.5 text-xs font-medium rounded-lg transition-all border"
              :class="filtroRapidoActivo === 'mesAnterior' ? 'bg-accent text-white border-accent shadow-sm' : 'bg-surface-marketing border-border-marketing text-muted-marketing hover:text-ink-marketing'"
            >
              Mes Anterior
            </button>
          </div>

          <!-- Selector de Granularidad (Día, Semana, Mes) -->
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing mr-1">Agrupar por:</span>
            <div class="inline-flex p-1 bg-border-marketing/30 rounded-lg border border-border-marketing/60">
              <button
                @click="cambiarAgrupacion('dia')"
                class="px-3 py-1 text-xs font-medium rounded-md transition-all"
                :class="agrupacion === 'dia' ? 'bg-surface-marketing text-accent shadow-sm font-semibold' : 'text-muted-marketing hover:text-ink-marketing'"
              >
                Día
              </button>
              <button
                @click="cambiarAgrupacion('semana')"
                class="px-3 py-1 text-xs font-medium rounded-md transition-all"
                :class="agrupacion === 'semana' ? 'bg-surface-marketing text-accent shadow-sm font-semibold' : 'text-muted-marketing hover:text-ink-marketing'"
              >
                Semana
              </button>
              <button
                @click="cambiarAgrupacion('mes')"
                class="px-3 py-1 text-xs font-medium rounded-md transition-all"
                :class="agrupacion === 'mes' ? 'bg-surface-marketing text-accent shadow-sm font-semibold' : 'text-muted-marketing hover:text-ink-marketing'"
              >
                Mes
              </button>
            </div>
          </div>
        </div>

        <!-- Selectores manuales de fecha -->
        <div class="flex flex-wrap items-center gap-3 pt-3 border-t border-border-marketing/40 text-xs sm:text-sm">
          <div class="flex items-center gap-2">
            <label class="text-muted-marketing font-medium">Desde:</label>
            <input
              type="date"
              v-model="fechaDesde"
              @change="handleFechaManual"
              class="px-3 py-1.5 bg-surface-marketing border border-border-marketing rounded-lg text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/30 text-xs sm:text-sm"
            />
          </div>
          <div class="flex items-center gap-2">
            <label class="text-muted-marketing font-medium">Hasta:</label>
            <input
              type="date"
              v-model="fechaHasta"
              @change="handleFechaManual"
              class="px-3 py-1.5 bg-surface-marketing border border-border-marketing rounded-lg text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/30 text-xs sm:text-sm"
            />
          </div>
        </div>
      </div>

      <!-- Alerta de Error -->
      <div v-if="error" class="p-4 bg-danger/10 border border-danger/30 rounded-xl text-danger text-sm flex items-center gap-3">
        <AlertTriangle class="w-5 h-5 flex-shrink-0" />
        <span>{{ error }}</span>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando && !reportes" class="py-16 text-center space-y-4">
        <RefreshCw class="w-8 h-8 text-accent animate-spin mx-auto" />
        <p class="text-sm text-muted-marketing">Calculando estadísticas y métricas del negocio...</p>
      </div>

      <!-- Contenido Principal de Reportes -->
      <div v-else-if="reportes" class="space-y-8 animate-in fade-in duration-200">
        <!-- 1. TARJETAS DE KPIS GLOBALES -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <!-- KPI: Total Citas -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-5 shadow-sm space-y-2">
            <div class="flex items-center justify-between text-muted-marketing">
              <span class="text-xs font-semibold uppercase tracking-wider">Total Citas</span>
              <Calendar class="w-5 h-5 text-accent" />
            </div>
            <div class="text-2xl sm:text-3xl font-bold font-serif text-ink-marketing" data-testid="kpi-total-citas">
              {{ reportes.kpis.totalCitas }}
            </div>
            <p class="text-xs text-muted-marketing">
              Registradas en el período
            </p>
          </div>

          <!-- KPI: Ingresos Estimados -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-5 shadow-sm space-y-2">
            <div class="flex items-center justify-between text-muted-marketing">
              <span class="text-xs font-semibold uppercase tracking-wider">Ingresos Estimados</span>
              <Coins class="w-5 h-5 text-emerald-500" />
            </div>
            <div class="text-2xl sm:text-3xl font-bold font-serif text-ink-marketing" data-testid="kpi-ingresos-estimados">
              S/ {{ reportes.kpis.ingresosEstimados.toFixed(2) }}
            </div>
            <p class="text-xs text-muted-marketing">
              Por servicios demandados
            </p>
          </div>

          <!-- KPI: Tasa de No-Show -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-5 shadow-sm space-y-2">
            <div class="flex items-center justify-between text-muted-marketing">
              <span class="text-xs font-semibold uppercase tracking-wider">Tasa de No-Show</span>
              <AlertTriangle class="w-5 h-5 text-amber-500" />
            </div>
            <div class="flex items-center gap-2">
              <span class="text-2xl sm:text-3xl font-bold font-serif text-ink-marketing" data-testid="kpi-tasa-noshow">
                {{ reportes.kpis.tasaNoShow.toFixed(2) }}%
              </span>
              <span
                class="px-2 py-0.5 text-xs font-semibold rounded-full border"
                :class="colorNoShowBadge(reportes.kpis.tasaNoShow)"
              >
                {{ reportes.tasaNoShow.totalNoShow }} inasistencias
              </span>
            </div>
            <p class="text-xs text-muted-marketing">
              De {{ reportes.tasaNoShow.totalCitasEsperadas }} citas esperadas
            </p>
          </div>

          <!-- KPI: Ocupación Promedio -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-5 shadow-sm space-y-2">
            <div class="flex items-center justify-between text-muted-marketing">
              <span class="text-xs font-semibold uppercase tracking-wider">Ocupación del Equipo</span>
              <TrendingUp class="w-5 h-5 text-accent" />
            </div>
            <div class="text-2xl sm:text-3xl font-bold font-serif text-ink-marketing" data-testid="kpi-ocupacion-promedio">
              {{ reportes.kpis.ocupacionPromedio.toFixed(2) }}%
            </div>
            <p class="text-xs text-muted-marketing">
              {{ (reportes.ocupacionPeluqueros.totalMinutosOcupados / 60).toFixed(1) }}h ocupadas / {{ (reportes.ocupacionPeluqueros.totalMinutosDisponibles / 60).toFixed(1) }}h disponibles
            </p>
          </div>
        </div>

        <!-- 2. EVOLUCIÓN DE CITAS POR PERÍODO (GRÁFICO NATIVO SVG + TABLA) -->
        <div class="bg-surface-marketing border border-border-marketing rounded-xl p-6 shadow-sm space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-lg font-bold font-serif text-ink-marketing flex items-center gap-2">
                <CalendarDays class="w-5 h-5 text-accent" />
                <span>Evolución de Citas por Período</span>
              </h2>
              <p class="text-xs text-muted-marketing">
                Volumen y distribución de citas por estado ({{ agrupacion === 'dia' ? 'diario' : agrupacion === 'semana' ? 'semanal' : 'mensual' }}).
              </p>
            </div>

            <!-- Leyenda de colores -->
            <div class="flex flex-wrap items-center gap-3 text-xs">
              <div class="flex items-center gap-1.5">
                <span class="w-3 h-3 rounded-sm bg-emerald-500"></span>
                <span>Completadas</span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-3 h-3 rounded-sm bg-accent"></span>
                <span>Confirmadas</span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-3 h-3 rounded-sm bg-amber-500"></span>
                <span>No-Show</span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="w-3 h-3 rounded-sm bg-danger"></span>
                <span>Canceladas</span>
              </div>
            </div>
          </div>

          <!-- Gráfico SVG de Barras Apiladas Interactivas -->
          <div v-if="reportes.citasPorPeriodo.citas.length > 0" class="pt-4 pb-2 overflow-x-auto">
            <div class="min-w-[500px] h-64 flex items-end gap-3 px-2 border-b border-border-marketing/60 relative">
              <div
                v-for="item in reportes.citasPorPeriodo.citas"
                :key="item.periodo"
                class="flex-1 flex flex-col items-center h-full justify-end group relative cursor-pointer"
              >
                <!-- Tooltip flotante hover -->
                <div class="absolute bottom-full mb-2 hidden group-hover:flex flex-col bg-surface-marketing border border-border-marketing shadow-xl rounded-lg p-2.5 text-xs z-30 pointer-events-none whitespace-nowrap min-w-[140px]">
                  <p class="font-bold text-ink-marketing border-b border-border-marketing/60 pb-1 mb-1">{{ item.periodo }}</p>
                  <div class="space-y-0.5 text-muted-marketing">
                    <p class="text-emerald-500 font-medium">✓ Completadas: {{ item.completadas }}</p>
                    <p class="text-accent font-medium">● Confirmadas: {{ item.confirmadas }}</p>
                    <p class="text-amber-500 font-medium">⚠ No-Show: {{ item.noShow }}</p>
                    <p class="text-danger font-medium">✕ Canceladas: {{ item.canceladas }}</p>
                    <p class="font-bold text-ink-marketing pt-1 border-t border-border-marketing/40 mt-1">Total: {{ item.total }}</p>
                  </div>
                </div>

                <!-- Barra apilada -->
                <div
                  class="w-full max-w-[42px] rounded-t flex flex-col justify-end overflow-hidden transition-all duration-300 group-hover:brightness-110"
                  :style="{ height: `${Math.max(8, (item.total / maxCitasPeriodo) * 100)}%` }"
                >
                  <!-- Segmento Canceladas -->
                  <div
                    v-if="item.canceladas > 0"
                    class="w-full bg-danger"
                    :style="{ height: `${(item.canceladas / item.total) * 100}%` }"
                  ></div>
                  <!-- Segmento No-Show -->
                  <div
                    v-if="item.noShow > 0"
                    class="w-full bg-amber-500"
                    :style="{ height: `${(item.noShow / item.total) * 100}%` }"
                  ></div>
                  <!-- Segmento Confirmadas -->
                  <div
                    v-if="item.confirmadas > 0"
                    class="w-full bg-accent"
                    :style="{ height: `${(item.confirmadas / item.total) * 100}%` }"
                  ></div>
                  <!-- Segmento Completadas -->
                  <div
                    v-if="item.completadas > 0"
                    class="w-full bg-emerald-500"
                    :style="{ height: `${(item.completadas / item.total) * 100}%` }"
                  ></div>
                </div>

                <!-- Etiqueta de Período debajo de la barra -->
                <span class="text-[10px] text-muted-marketing mt-2 truncate max-w-[50px] text-center">
                  {{ item.periodo.slice(-5) }}
                </span>
              </div>
            </div>
          </div>

          <div v-else class="py-12 text-center text-sm text-muted-marketing">
            No se registraron citas en el período seleccionado.
          </div>

          <!-- Botón de Alternancia de Tabla Detallada -->
          <div class="border-t border-border-marketing/60 pt-3 flex justify-between items-center">
            <button
              @click="mostrarTablaCitas = !mostrarTablaCitas"
              class="text-xs font-semibold text-accent hover:underline flex items-center gap-1 focus:outline-none"
            >
              <span>{{ mostrarTablaCitas ? 'Ocultar tabla de desglose' : 'Ver tabla de desglose detallado' }}</span>
              <ChevronDown v-if="!mostrarTablaCitas" class="w-3.5 h-3.5" />
              <ChevronUp v-else class="w-3.5 h-3.5" />
            </button>
            <span class="text-xs text-muted-marketing">Total: {{ reportes.citasPorPeriodo.totalCitas }} citas</span>
          </div>

          <!-- Tabla Desglosada -->
          <div v-if="mostrarTablaCitas && reportes.citasPorPeriodo.citas.length > 0" class="overflow-x-auto">
            <table class="w-full text-left text-xs border border-border-marketing rounded-lg overflow-hidden">
              <thead class="bg-surface-marketing/80 text-muted-marketing uppercase text-[10px] font-semibold border-b border-border-marketing">
                <tr>
                  <th class="py-2.5 px-3">Período</th>
                  <th class="py-2.5 px-3 text-center">Total</th>
                  <th class="py-2.5 px-3 text-center text-emerald-500">Completadas</th>
                  <th class="py-2.5 px-3 text-center text-accent">Confirmadas</th>
                  <th class="py-2.5 px-3 text-center text-amber-500">No-Show</th>
                  <th class="py-2.5 px-3 text-center text-danger">Canceladas</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border-marketing/60">
                <tr v-for="c in reportes.citasPorPeriodo.citas" :key="c.periodo" class="hover:bg-border-marketing/20 transition-colors">
                  <td class="py-2 px-3 font-medium text-ink-marketing">{{ c.periodo }}</td>
                  <td class="py-2 px-3 text-center font-bold">{{ c.total }}</td>
                  <td class="py-2 px-3 text-center text-emerald-600 dark:text-emerald-400 font-semibold">{{ c.completadas }}</td>
                  <td class="py-2 px-3 text-center text-accent font-semibold">{{ c.confirmadas }}</td>
                  <td class="py-2 px-3 text-center text-amber-600 dark:text-amber-400 font-semibold">{{ c.noShow }}</td>
                  <td class="py-2 px-3 text-center text-danger font-semibold">{{ c.canceladas }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 3. GRID 2 COLUMNAS: SERVICIOS MÁS SOLICITADOS & FIDELIDAD/NO-SHOW -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <!-- Columna 1: Ranking de Servicios Más Solicitados -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-6 shadow-sm space-y-4">
            <div class="flex items-center justify-between border-b border-border-marketing/60 pb-3">
              <h2 class="text-base font-bold font-serif text-ink-marketing flex items-center gap-2">
                <Scissors class="w-5 h-5 text-accent" />
                <span>Servicios Más Solicitados</span>
              </h2>
              <span class="text-xs text-muted-marketing">
                {{ reportes.serviciosMasSolicitados.totalReservasPeriodo }} reservas efectivas
              </span>
            </div>

            <div v-if="reportes.serviciosMasSolicitados.servicios.length > 0" class="space-y-4 pt-1">
              <div
                v-for="(s, index) in reportes.serviciosMasSolicitados.servicios"
                :key="s.servicioId"
                class="space-y-1.5"
              >
                <div class="flex items-center justify-between text-xs sm:text-sm">
                  <div class="flex items-center gap-2 truncate max-w-[200px] sm:max-w-[260px]">
                    <span class="font-bold text-muted-marketing w-5">
                      {{ index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.` }}
                    </span>
                    <span class="font-semibold text-ink-marketing truncate">{{ s.servicioNombre }}</span>
                  </div>
                  <div class="flex items-center gap-3 text-xs">
                    <span class="text-muted-marketing">{{ s.totalReservas }} citas ({{ s.porcentaje }}%)</span>
                    <span class="font-semibold text-accent">S/ {{ s.ingresosEstimados.toFixed(2) }}</span>
                  </div>
                </div>

                <!-- Barra de Progreso de Participación -->
                <div class="w-full h-2.5 bg-border-marketing/40 rounded-full overflow-hidden">
                  <div
                    class="h-full bg-accent rounded-full transition-all duration-500"
                    :style="{ width: `${s.porcentaje}%` }"
                  ></div>
                </div>
              </div>
            </div>

            <div v-else class="py-8 text-center text-sm text-muted-marketing">
              No hay datos de servicios solicitados en este rango.
            </div>
          </div>

          <!-- Columna 2: Tasa de No-Show y Asistencia -->
          <div class="bg-surface-marketing border border-border-marketing rounded-xl p-6 shadow-sm space-y-5">
            <div class="flex items-center justify-between border-b border-border-marketing/60 pb-3">
              <h2 class="text-base font-bold font-serif text-ink-marketing flex items-center gap-2">
                <AlertTriangle class="w-5 h-5 text-amber-500" />
                <span>Asistencia y Tasa de No-Show</span>
              </h2>
              <span
                class="px-2.5 py-0.5 text-xs font-semibold rounded-full border"
                :class="colorNoShowBadge(reportes.tasaNoShow.tasaNoShow)"
              >
                {{ reportes.tasaNoShow.tasaNoShow }}% Inasistencia
              </span>
            </div>

            <div class="space-y-4 pt-2">
              <!-- Barra de Distribución Asistencia vs No-Show -->
              <div class="space-y-1.5">
                <div class="flex justify-between text-xs text-muted-marketing">
                  <span>Asistieron ({{ (100 - reportes.tasaNoShow.tasaNoShow).toFixed(2) }}%)</span>
                  <span>No-Show ({{ reportes.tasaNoShow.tasaNoShow.toFixed(2) }}%)</span>
                </div>
                <div class="w-full h-4 bg-border-marketing/40 rounded-full overflow-hidden flex">
                  <div
                    class="h-full bg-emerald-500 transition-all duration-500"
                    :style="{ width: `${Math.max(0, 100 - reportes.tasaNoShow.tasaNoShow)}%` }"
                  ></div>
                  <div
                    class="h-full bg-amber-500 transition-all duration-500"
                    :style="{ width: `${reportes.tasaNoShow.tasaNoShow}%` }"
                  ></div>
                </div>
              </div>

              <!-- Desglose numérico -->
              <div class="grid grid-cols-3 gap-3 pt-2">
                <div class="p-3 bg-surface-marketing/60 border border-border-marketing rounded-lg text-center space-y-0.5">
                  <span class="text-[10px] uppercase font-semibold text-muted-marketing">Completadas</span>
                  <p class="text-base font-bold text-emerald-500">{{ reportes.tasaNoShow.totalCompletadas }}</p>
                </div>
                <div class="p-3 bg-surface-marketing/60 border border-border-marketing rounded-lg text-center space-y-0.5">
                  <span class="text-[10px] uppercase font-semibold text-muted-marketing">Confirmadas</span>
                  <p class="text-base font-bold text-accent">{{ reportes.tasaNoShow.totalConfirmadas }}</p>
                </div>
                <div class="p-3 bg-surface-marketing/60 border border-border-marketing rounded-lg text-center space-y-0.5">
                  <span class="text-[10px] uppercase font-semibold text-muted-marketing">No-Show</span>
                  <p class="text-base font-bold text-amber-500">{{ reportes.tasaNoShow.totalNoShow }}</p>
                </div>
              </div>

              <div class="p-3 rounded-lg bg-border-marketing/20 text-xs text-muted-marketing flex items-start gap-2">
                <CheckCircle2 class="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                <p>
                  Las citas canceladas con anticipación se excluyen del cálculo para no alterar la tasa real de inasistencias en agenda.
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- 4. CAPACIDAD Y OCUPACIÓN POR PELUQUERO -->
        <div class="bg-surface-marketing border border-border-marketing rounded-xl p-6 shadow-sm space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-marketing/60 pb-4">
            <div>
              <h2 class="text-lg font-bold font-serif text-ink-marketing flex items-center gap-2">
                <Users class="w-5 h-5 text-accent" />
                <span>Capacidad y Ocupación del Equipo</span>
              </h2>
              <p class="text-xs text-muted-marketing">
                Porcentaje de tiempo laboral ocupado en citas vs disponibilidad total en el período.
              </p>
            </div>
            <div class="text-right">
              <span class="text-xs text-muted-marketing">Ocupación Promedio:</span>
              <p class="text-lg font-bold text-accent">{{ reportes.ocupacionPeluqueros.tasaOcupacionPromedio }}%</p>
            </div>
          </div>

          <div v-if="reportes.ocupacionPeluqueros.peluqueros.length > 0" class="space-y-5">
            <div
              v-for="pel in reportes.ocupacionPeluqueros.peluqueros"
              :key="pel.peluqueroId"
              class="p-4 rounded-xl border border-border-marketing/80 bg-surface-marketing/40 space-y-3"
            >
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center font-bold text-xs text-accent">
                    {{ pel.peluqueroNombre.slice(0, 2).toUpperCase() }}
                  </div>
                  <div>
                    <h3 class="text-sm font-semibold text-ink-marketing">{{ pel.peluqueroNombre }}</h3>
                    <p class="text-xs text-muted-marketing">
                      {{ pel.totalReservas }} citas asignadas
                    </p>
                  </div>
                </div>

                <!-- Métricas de Horas -->
                <div class="flex items-center gap-4 text-xs">
                  <div class="text-right">
                    <span class="text-muted-marketing">Ocupado / Disponible:</span>
                    <p class="font-semibold text-ink-marketing">
                      {{ (pel.minutosOcupados / 60).toFixed(1) }}h / {{ (pel.minutosDisponibles / 60).toFixed(1) }}h
                    </p>
                  </div>
                  <div class="text-right pl-3 border-l border-border-marketing">
                    <span class="text-muted-marketing">Ocupación:</span>
                    <p class="text-sm font-bold text-accent">{{ pel.tasaOcupacion }}%</p>
                  </div>
                </div>
              </div>

              <!-- Barra de Saturación / Ocupación -->
              <div class="w-full h-3 bg-border-marketing/50 rounded-full overflow-hidden">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  :class="colorOcupacionBar(pel.tasaOcupacion)"
                  :style="{ width: `${Math.min(100, pel.tasaOcupacion)}%` }"
                ></div>
              </div>
            </div>
          </div>

          <div v-else class="py-8 text-center text-sm text-muted-marketing">
            No hay peluqueros registrados en el sistema.
          </div>
        </div>

        <!-- Reporte de Comisiones / Pago a Barberos -->
        <div v-if="comisiones?.reglaAplicada" class="bg-surface-marketing border border-border-marketing rounded-xl p-6 space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border-marketing/60 pb-4">
            <div>
              <h2 class="text-base font-semibold text-ink-marketing flex items-center gap-2">
                <Coins class="w-5 h-5 text-accent" />
                <span>Liquidación / Pago a Barberos</span>
              </h2>
              <p class="text-xs text-muted-marketing mt-0.5">
                Regla activa:
                <strong class="text-accent">
                  {{
                    comisiones.reglaAplicada.tipo === 'MONTO_FIJO'
                      ? `S/ ${comisiones.reglaAplicada.montoFijo.toFixed(2)} fijos por cita`
                      : `${comisiones.reglaAplicada.porcentaje}% por servicio`
                  }}
                </strong>
                · Configúralo en <RouterLink to="/admin/configuracion" class="underline text-accent">Configuración</RouterLink>.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span class="text-muted-marketing block">Total Generado</span>
                <span class="font-bold text-ink-marketing">S/ {{ comisiones.totales.totalIngresosGenerados.toFixed(2) }}</span>
              </div>
              <div>
                <span class="text-muted-marketing block">Total a Pagar</span>
                <span class="font-bold text-emerald-400">S/ {{ comisiones.totales.totalAPagarBarberos.toFixed(2) }}</span>
              </div>
              <div>
                <span class="text-muted-marketing block">Neto Local</span>
                <span class="font-bold text-accent">S/ {{ comisiones.totales.gananciaNetaLocal.toFixed(2) }}</span>
              </div>
            </div>
          </div>

          <div v-if="comisiones.barberos.length > 0" class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-bg-marketing/60 text-muted-marketing uppercase text-[10px] tracking-wider">
                <tr>
                  <th class="py-3 px-4">Barbero</th>
                  <th class="py-3 px-4">Citas (Compl. / Conf.)</th>
                  <th class="py-3 px-4 text-right">Ingresos Generados</th>
                  <th class="py-3 px-4 text-right">Comisión a Pagar</th>
                  <th class="py-3 px-4 text-right">Ganancia Local</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border-marketing/40">
                <tr v-for="b in comisiones.barberos" :key="b.peluqueroId" class="hover:bg-white/[0.02]">
                  <td class="py-3 px-4">
                    <p class="font-bold text-ink-marketing">{{ b.peluqueroNombre }}</p>
                    <p class="text-[11px] text-muted-marketing">{{ b.peluqueroEmail }}</p>
                  </td>
                  <td class="py-3 px-4 font-mono">
                    {{ b.totalCitas }} <span class="text-muted-marketing">({{ b.citasCompletadas }} / {{ b.citasConfirmadas }})</span>
                  </td>
                  <td class="py-3 px-4 text-right font-mono">S/ {{ b.ingresosGenerados.toFixed(2) }}</td>
                  <td class="py-3 px-4 text-right font-mono font-bold text-emerald-400">S/ {{ b.comisionAPagar.toFixed(2) }}</td>
                  <td class="py-3 px-4 text-right font-mono font-bold text-accent">S/ {{ b.gananciaLocal.toFixed(2) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </AdminLayout>
</template>
