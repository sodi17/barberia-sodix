<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  Settings,
  Percent,
  Coins,
  Clock,
  CalendarRange,
  ShieldAlert,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  DollarSign,
  ToggleLeft,
  ToggleRight,
  Calculator,
  Ban,
  Receipt,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import type {
  ConfiguracionAdminDto,
  TipoAbono,
  AccionCancelacionTardia,
  TipoPenalizacionCancelacion,
} from '@barberia-sodix/shared';

// Estado del formulario
const cargando = ref(false);
const guardando = ref(false);
const mensajeExito = ref<string | null>(null);
const errorMensaje = ref<string | null>(null);

// Datos del formulario
const form = ref<ConfiguracionAdminDto>({
  tipoAbono: 'PORCENTAJE',
  porcentajeAbono: 100,
  montoFijoAbono: 20,
  anticipacionMinimaHoras: 2,
  horizonteMaximoDias: 30,
  limiteCancelacionHoras: 2,
  ventanaReservaTemporalMinutos: 15,
  permitirPagoEnLocalReservaManual: false,
  accionCancelacionTardia: 'BLOQUEAR',
  tipoPenalizacionCancelacion: 'PORCENTAJE',
  porcentajePenalizacionCancelacion: 50,
  montoFijoPenalizacionCancelacion: 15,
  tipoComisionBarbero: 'PORCENTAJE',
  porcentajeComisionBarbero: 0,
  montoFijoComisionBarbero: 0,
});

// Respaldo para restaurar cambios
const configOriginal = ref<ConfiguracionAdminDto | null>(null);

// Simulador de cálculo de abono
const precioSimulador = ref<number>(40);

// Simulador de cálculo de penalización tardía
const abonoSimuladorPenalizacion = ref<number>(50);

const hayCambios = computed(() => {
  if (!configOriginal.value) return false;
  return (
    form.value.tipoAbono !== configOriginal.value.tipoAbono ||
    form.value.porcentajeAbono !== configOriginal.value.porcentajeAbono ||
    form.value.montoFijoAbono !== configOriginal.value.montoFijoAbono ||
    form.value.anticipacionMinimaHoras !== configOriginal.value.anticipacionMinimaHoras ||
    form.value.horizonteMaximoDias !== configOriginal.value.horizonteMaximoDias ||
    form.value.limiteCancelacionHoras !== configOriginal.value.limiteCancelacionHoras ||
    form.value.ventanaReservaTemporalMinutos !== configOriginal.value.ventanaReservaTemporalMinutos ||
    form.value.permitirPagoEnLocalReservaManual !== configOriginal.value.permitirPagoEnLocalReservaManual ||
    form.value.accionCancelacionTardia !== configOriginal.value.accionCancelacionTardia ||
    form.value.tipoPenalizacionCancelacion !== configOriginal.value.tipoPenalizacionCancelacion ||
    form.value.porcentajePenalizacionCancelacion !== configOriginal.value.porcentajePenalizacionCancelacion ||
    form.value.montoFijoPenalizacionCancelacion !== configOriginal.value.montoFijoPenalizacionCancelacion ||
    form.value.tipoComisionBarbero !== configOriginal.value.tipoComisionBarbero ||
    form.value.porcentajeComisionBarbero !== configOriginal.value.porcentajeComisionBarbero ||
    form.value.montoFijoComisionBarbero !== configOriginal.value.montoFijoComisionBarbero
  );
});

// Cálculo reactivo para el simulador
const calculoSimulado = computed(() => {
  const precio = Math.max(0, Number(precioSimulador.value) || 0);
  if (precio === 0) return { montoAbono: 0, saldoPendiente: 0, pctEfectivo: 0 };

  let montoAbono = 0;
  if (form.value.tipoAbono === 'PORCENTAJE') {
    const pct = Math.min(100, Math.max(0, Number(form.value.porcentajeAbono) || 0));
    montoAbono = Math.round((precio * pct) / 100 * 100) / 100;
  } else {
    const fijo = Math.max(0, Number(form.value.montoFijoAbono) || 0);
    montoAbono = Math.min(precio, Math.round(fijo * 100) / 100);
  }

  const saldoPendiente = Math.max(0, Math.round((precio - montoAbono) * 100) / 100);
  const pctEfectivo = Math.round((montoAbono / precio) * 100);

  return {
    montoAbono,
    saldoPendiente,
    pctEfectivo,
  };
});

// Cálculo reactivo para el simulador de penalización de cancelación tardía
const calculoPenalizacionSimulado = computed(() => {
  const abono = Math.max(0, Number(abonoSimuladorPenalizacion.value) || 0);
  if (abono === 0) {
    return {
      bloqueado: form.value.accionCancelacionTardia === 'BLOQUEAR',
      montoRetenido: 0,
      montoReembolso: 0,
      pctEfectivoRetencion: 0,
    };
  }

  if (form.value.accionCancelacionTardia === 'BLOQUEAR') {
    return {
      bloqueado: true,
      montoRetenido: 0,
      montoReembolso: 0,
      pctEfectivoRetencion: 0,
    };
  }

  let montoReembolso = 0;
  let montoRetenido = 0;

  if (form.value.tipoPenalizacionCancelacion === 'PORCENTAJE') {
    const pct = Math.min(100, Math.max(0, Number(form.value.porcentajePenalizacionCancelacion) || 0));
    // Regla de redondeo a favor de la barbería: Math.floor en el reembolso
    const factorDevolucion = (100 - pct) / 100;
    montoReembolso = Math.floor(abono * factorDevolucion);
    montoRetenido = Math.round((abono - montoReembolso) * 100) / 100;
  } else {
    const fijo = Math.max(0, Number(form.value.montoFijoPenalizacionCancelacion) || 0);
    montoRetenido = Math.min(abono, fijo);
    montoReembolso = Math.round((abono - montoRetenido) * 100) / 100;
  }

  const pctEfectivoRetencion = abono > 0 ? Math.round((montoRetenido / abono) * 100) : 0;

  return {
    bloqueado: false,
    montoRetenido,
    montoReembolso,
    pctEfectivoRetencion,
  };
});

async function cargarConfiguracion() {
  cargando.value = true;
  errorMensaje.value = null;
  try {
    const res = await fetch('/api/admin/configuracion', {
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error(`Error ${res.status}: No se pudo cargar la configuración`);
    }

    const data: ConfiguracionAdminDto = await res.json();
    form.value = { ...data };
    configOriginal.value = { ...data };
  } catch (err: any) {
    errorMensaje.value = err.message || 'Error al conectar con el servidor';
  } finally {
    cargando.value = false;
  }
}

function restaurarCambios() {
  if (configOriginal.value) {
    form.value = { ...configOriginal.value };
    mensajeExito.value = null;
    errorMensaje.value = null;
  }
}

function seleccionarPresetPorcentaje(pct: number) {
  form.value.tipoAbono = 'PORCENTAJE';
  form.value.porcentajeAbono = pct;
}

function seleccionarPresetPenalizacionPct(pct: number) {
  form.value.accionCancelacionTardia = 'PERMITIR_CON_PENALIZACION';
  form.value.tipoPenalizacionCancelacion = 'PORCENTAJE';
  form.value.porcentajePenalizacionCancelacion = pct;
}

function seleccionarPresetPenalizacionFijo(fijo: number) {
  form.value.accionCancelacionTardia = 'PERMITIR_CON_PENALIZACION';
  form.value.tipoPenalizacionCancelacion = 'MONTO_FIJO';
  form.value.montoFijoPenalizacionCancelacion = fijo;
}

async function guardarConfiguracion() {
  guardando.value = true;
  errorMensaje.value = null;
  mensajeExito.value = null;

  // Validaciones del lado del cliente
  if (form.value.tipoAbono === 'PORCENTAJE') {
    if (form.value.porcentajeAbono < 0 || form.value.porcentajeAbono > 100) {
      errorMensaje.value = 'El porcentaje de abono debe estar entre 0% y 100%.';
      guardando.value = false;
      return;
    }
  } else {
    if (form.value.montoFijoAbono < 0) {
      errorMensaje.value = 'El monto fijo de abono no puede ser negativo.';
      guardando.value = false;
      return;
    }
  }

  if (form.value.accionCancelacionTardia === 'PERMITIR_CON_PENALIZACION') {
    if (form.value.tipoPenalizacionCancelacion === 'PORCENTAJE') {
      if (
        form.value.porcentajePenalizacionCancelacion < 0 ||
        form.value.porcentajePenalizacionCancelacion > 100
      ) {
        errorMensaje.value = 'El porcentaje de penalización debe estar entre 0% y 100%.';
        guardando.value = false;
        return;
      }
    } else {
      if (form.value.montoFijoPenalizacionCancelacion < 0) {
        errorMensaje.value = 'El monto fijo de penalización no puede ser negativo.';
        guardando.value = false;
        return;
      }
    }
  }

  try {
    const res = await fetch('/api/admin/configuracion', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(form.value),
    });

    const data = await res.json();

    if (!res.ok) {
      const msg = data.message ? (Array.isArray(data.message) ? data.message.join(', ') : data.message) : 'Error al guardar';
      throw new Error(msg);
    }

    form.value = { ...data };
    configOriginal.value = { ...data };
    mensajeExito.value = 'Configuración guardada exitosamente.';

    setTimeout(() => {
      if (mensajeExito.value) mensajeExito.value = null;
    }, 4000);
  } catch (err: any) {
    errorMensaje.value = err.message || 'Error al guardar la configuración';
  } finally {
    guardando.value = false;
  }
}

onMounted(() => {
  cargarConfiguracion();
});
</script>

<template>
  <AdminLayout>
    <div class="max-w-5xl mx-auto space-y-8 py-8 px-4 sm:px-6 lg:px-8">
      
      <!-- Encabezado de Página -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="flex items-center gap-3">
            <div class="p-2.5 rounded-xl bg-accent/10 border border-accent/20 text-accent">
              <Settings class="w-6 h-6" />
            </div>
            <div>
              <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-ink-marketing">
                Configuración del Sistema
              </h1>
              <p class="text-sm text-muted-marketing mt-0.5">
                Políticas de abonos, pasarela de pago, anticipación y reglas de agendamiento
              </p>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <button
            type="button"
            @click="restaurarCambios"
            :disabled="!hayCambios || guardando || cargando"
            class="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-border-marketing text-ink-marketing hover:bg-surface-marketing/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            data-testid="btn-restaurar-config"
          >
            <RotateCcw class="w-4 h-4" />
            <span>Deshacer</span>
          </button>

          <button
            type="button"
            @click="guardarConfiguracion"
            :disabled="!hayCambios || guardando || cargando"
            class="flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-accent text-bg-marketing hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-accent/10 transition-all"
            data-testid="btn-guardar-config"
          >
            <Save class="w-4 h-4" />
            <span>{{ guardando ? 'Guardando...' : 'Guardar Cambios' }}</span>
          </button>
        </div>
      </div>

      <!-- Alertas de Estado -->
      <div v-if="mensajeExito" class="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center gap-3 animate-in fade-in" data-testid="alerta-exito">
        <CheckCircle2 class="w-5 h-5 flex-shrink-0" />
        <span class="text-sm font-medium">{{ mensajeExito }}</span>
      </div>

      <div v-if="errorMensaje" class="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center gap-3 animate-in fade-in" data-testid="alerta-error">
        <AlertCircle class="w-5 h-5 flex-shrink-0" />
        <span class="text-sm font-medium">{{ errorMensaje }}</span>
      </div>

      <!-- Estado de Carga Inicial -->
      <div v-if="cargando" class="py-20 text-center text-muted-marketing">
        <div class="inline-block animate-spin w-8 h-8 border-4 border-accent border-t-transparent rounded-full mb-3"></div>
        <p class="text-sm">Cargando parámetros de configuración...</p>
      </div>

      <form v-else @submit.prevent="guardarConfiguracion" class="space-y-8">

        <!-- SECCIÓN 1: Política de Pagos y Abonos -->
        <section class="bg-surface-marketing/60 border border-border-marketing rounded-2xl p-6 sm:p-8 space-y-6 backdrop-blur shadow-sm">
          <div class="flex items-center justify-between border-b border-border-marketing/60 pb-4">
            <div class="flex items-center gap-3">
              <div class="p-2 rounded-lg bg-accent/10 text-accent">
                <Coins class="w-5 h-5" />
              </div>
              <div>
                <h2 class="text-lg font-bold text-ink-marketing">Política de Pagos y Abonos (F-41)</h2>
                <p class="text-xs text-muted-marketing">Define si los clientes pagan un porcentaje o un monto fijo al reservar en línea</p>
              </div>
            </div>
            <span class="text-xs px-2.5 py-1 rounded-full font-medium bg-accent/10 text-accent border border-accent/20">
              RN-13-bis / RN-17
            </span>
          </div>

          <!-- Selector de Modo de Abono (Exclusión Mutua) -->
          <div>
            <label class="block text-sm font-semibold text-ink-marketing mb-2">
              Modalidad de Cobro Requerido para Confirmar Reserva
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              <!-- Opción: Porcentaje -->
              <div
                @click="form.tipoAbono = 'PORCENTAJE'"
                class="cursor-pointer p-4 rounded-xl border-2 transition-all"
                :class="form.tipoAbono === 'PORCENTAJE'
                  ? 'border-accent bg-accent/5 ring-1 ring-accent'
                  : 'border-border-marketing bg-surface-marketing/30 hover:border-border-marketing/80'"
                data-testid="opcion-abono-porcentaje"
              >
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <Percent class="w-5 h-5 text-accent" />
                    <span class="font-bold text-sm text-ink-marketing">Porcentaje del Servicio</span>
                  </div>
                  <input
                    type="radio"
                    name="tipoAbono"
                    value="PORCENTAJE"
                    v-model="form.tipoAbono"
                    class="text-accent focus:ring-accent"
                  />
                </div>
                <p class="text-xs text-muted-marketing mt-2">
                  El cliente abona una fracción proporcional (ej. 50% o 100%) según el precio de cada servicio.
                </p>
              </div>

              <!-- Opción: Monto Fijo -->
              <div
                @click="form.tipoAbono = 'MONTO_FIJO'"
                class="cursor-pointer p-4 rounded-xl border-2 transition-all"
                :class="form.tipoAbono === 'MONTO_FIJO'
                  ? 'border-accent bg-accent/5 ring-1 ring-accent'
                  : 'border-border-marketing bg-surface-marketing/30 hover:border-border-marketing/80'"
                data-testid="opcion-abono-monto-fijo"
              >
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <DollarSign class="w-5 h-5 text-accent" />
                    <span class="font-bold text-sm text-ink-marketing">Monto Fijo en Soles (S/)</span>
                  </div>
                  <input
                    type="radio"
                    name="tipoAbono"
                    value="MONTO_FIJO"
                    v-model="form.tipoAbono"
                    class="text-accent focus:ring-accent"
                  />
                </div>
                <p class="text-xs text-muted-marketing mt-2">
                  Monto uniforme para cualquier reserva (ej. S/ 20.00). Si el servicio cuesta menos, se cobra el total.
                </p>
              </div>

            </div>
          </div>

          <!-- Configuración Específica según Modo -->
          <div class="p-5 rounded-xl bg-surface-marketing/40 border border-border-marketing space-y-4">
            
            <!-- Campo de Porcentaje -->
            <div v-if="form.tipoAbono === 'PORCENTAJE'" class="space-y-3" data-testid="seccion-input-porcentaje">
              <div class="flex items-center justify-between">
                <label for="porcentajeAbono" class="text-sm font-semibold text-ink-marketing">
                  Porcentaje de Abono Requerido
                </label>
                <span class="text-lg font-bold text-accent">{{ form.porcentajeAbono }}%</span>
              </div>

              <div class="flex items-center gap-4">
                <input
                  id="porcentajeAbonoSlider"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  v-model.number="form.porcentajeAbono"
                  class="w-full accent-accent cursor-pointer"
                />
                <div class="flex items-center gap-2 flex-shrink-0">
                  <input
                    id="porcentajeAbono"
                    type="number"
                    min="0"
                    max="100"
                    v-model.number="form.porcentajeAbono"
                    class="w-20 bg-surface-marketing border border-border-marketing rounded-lg px-2.5 py-1.5 text-center font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                    data-testid="input-porcentaje-abono"
                  />
                  <span class="text-sm font-bold text-muted-marketing select-none">%</span>
                </div>
              </div>

              <!-- Presets Rápidos -->
              <div class="flex flex-wrap gap-2 pt-1">
                <span class="text-xs text-muted-marketing self-center mr-1">Valores habituales:</span>
                <button
                  type="button"
                  @click="seleccionarPresetPorcentaje(100)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajeAbono === 100 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  100% (Pago Total)
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPorcentaje(50)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajeAbono === 50 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  50% (Mitad)
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPorcentaje(30)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajeAbono === 30 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  30% (Anticipo)
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPorcentaje(0)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajeAbono === 0 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  0% (Pago en Local)
                </button>
              </div>
            </div>

            <!-- Campo de Monto Fijo -->
            <div v-else class="space-y-3" data-testid="seccion-input-monto-fijo">
              <label for="montoFijoAbono" class="block text-sm font-semibold text-ink-marketing">
                Monto Fijo Requerido por Reserva (Soles)
              </label>
              <div class="relative max-w-xs">
                <span class="absolute left-3 top-2 text-muted-marketing text-sm font-bold">S/</span>
                <input
                  id="montoFijoAbono"
                  type="number"
                  min="0"
                  step="0.50"
                  v-model.number="form.montoFijoAbono"
                  placeholder="20.00"
                  class="w-full bg-surface-marketing border border-border-marketing rounded-lg pl-9 pr-3 py-2 font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                  data-testid="input-monto-fijo-abono"
                />
              </div>
              <p class="text-xs text-muted-marketing">
                Si el precio de un servicio fuese menor al monto fijo configurado, el sistema cobrará como máximo el 100% del servicio sin excederse.
              </p>
            </div>

            <!-- Simulador Interactivo en Vivo -->
            <div class="mt-4 pt-4 border-t border-border-marketing/60 bg-bg-marketing/60 rounded-xl p-4 space-y-3">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <Calculator class="w-4 h-4 text-accent" />
                  <span class="text-xs font-bold uppercase tracking-wider text-accent">Simulador de Desglose en Tiempo Real</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-xs text-muted-marketing">Ejemplo Servicio:</span>
                  <div class="relative w-24">
                    <span class="absolute left-2 top-1 text-xs text-muted-marketing">S/</span>
                    <input
                      type="number"
                      v-model.number="precioSimulador"
                      min="1"
                      step="5"
                      class="w-full bg-surface-marketing border border-border-marketing rounded px-2 pl-6 py-0.5 text-xs font-bold text-right"
                    />
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div class="p-2.5 rounded-lg bg-surface-marketing border border-border-marketing">
                  <span class="text-[11px] text-muted-marketing block">Precio del Servicio</span>
                  <span class="text-sm font-bold text-ink-marketing">S/ {{ Number(precioSimulador || 0).toFixed(2) }}</span>
                </div>
                <div class="p-2.5 rounded-lg bg-accent/10 border border-accent/20">
                  <span class="text-[11px] text-accent font-semibold block">Abono en Línea (Culqi)</span>
                  <span class="text-sm font-bold text-accent">S/ {{ calculoSimulado.montoAbono.toFixed(2) }}</span>
                  <span class="text-[10px] text-accent/80 block">({{ calculoSimulado.pctEfectivo }}% del total)</span>
                </div>
                <div class="p-2.5 rounded-lg bg-surface-marketing border border-border-marketing">
                  <span class="text-[11px] text-muted-marketing block">Saldo Restante en Local</span>
                  <span class="text-sm font-bold text-ink-marketing">S/ {{ calculoSimulado.saldoPendiente.toFixed(2) }}</span>
                  <span class="text-[10px] text-muted-marketing block">Cobro en efectivo / POS</span>
                </div>
              </div>
            </div>

          </div>

          <div class="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-2.5">
            <HelpCircle class="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-400" />
            <p>
              <strong>Regla de Instantánea (RN-13-bis):</strong> Los cambios en la política de abonos solo aplican a las <em>nuevas reservas</em> creadas a partir de este momento. Las reservas ya confirmadas conservan exactamente los montos registrados en su fecha de creación.
            </p>
          </div>
        </section>

        <!-- SECCIÓN 2: Reglas de Agendamiento y Tiempos -->
        <section class="bg-surface-marketing/60 border border-border-marketing rounded-2xl p-6 sm:p-8 space-y-6 backdrop-blur shadow-sm">
          <div class="flex items-center justify-between border-b border-border-marketing/60 pb-4">
            <div class="flex items-center gap-3">
              <div class="p-2 rounded-lg bg-accent/10 text-accent">
                <Clock class="w-5 h-5" />
              </div>
              <div>
                <h2 class="text-lg font-bold text-ink-marketing">Reglas de Agendamiento y Tiempos (F-42)</h2>
                <p class="text-xs text-muted-marketing">Controla anticipación, horizontes de calendario y ventanas de bloqueo</p>
              </div>
            </div>
            <span class="text-xs px-2.5 py-1 rounded-full font-medium bg-accent/10 text-accent border border-accent/20">
              RN-01 / RN-03 / RN-10
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            <!-- Anticipación Mínima -->
            <div class="p-4 rounded-xl bg-surface-marketing/40 border border-border-marketing space-y-2">
              <div class="flex items-center justify-between">
                <label for="anticipacionMinima" class="text-sm font-semibold text-ink-marketing">
                  Anticipación Mínima (Horas)
                </label>
                <Clock class="w-4 h-4 text-muted-marketing" />
              </div>
              <input
                id="anticipacionMinima"
                type="number"
                min="0"
                v-model.number="form.anticipacionMinimaHoras"
                class="w-full bg-surface-marketing border border-border-marketing rounded-lg px-3 py-2 font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                data-testid="input-anticipacion-minima"
              />
              <p class="text-xs text-muted-marketing">
                Tiempo mínimo de antelación con el que un cliente puede solicitar una cita (ej. 2 horas antes).
              </p>
            </div>

            <!-- Horizonte Máximo -->
            <div class="p-4 rounded-xl bg-surface-marketing/40 border border-border-marketing space-y-2">
              <div class="flex items-center justify-between">
                <label for="horizonteMaximo" class="text-sm font-semibold text-ink-marketing">
                  Horizonte Máximo de Reserva (Días)
                </label>
                <CalendarRange class="w-4 h-4 text-muted-marketing" />
              </div>
              <input
                id="horizonteMaximo"
                type="number"
                min="1"
                v-model.number="form.horizonteMaximoDias"
                class="w-full bg-surface-marketing border border-border-marketing rounded-lg px-3 py-2 font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                data-testid="input-horizonte-maximo"
              />
              <p class="text-xs text-muted-marketing">
                Cantidad máxima de días a futuro que se abren en el calendario para reservar citas (ej. 30 días).
              </p>
            </div>

            <!-- Límite de Cancelación -->
            <div class="p-4 rounded-xl bg-surface-marketing/40 border border-border-marketing space-y-2">
              <div class="flex items-center justify-between">
                <label for="limiteCancelacion" class="text-sm font-semibold text-ink-marketing">
                  Límite para Cancelación con Reembolso (Horas)
                </label>
                <ShieldAlert class="w-4 h-4 text-muted-marketing" />
              </div>
              <input
                id="limiteCancelacion"
                type="number"
                min="0"
                v-model.number="form.limiteCancelacionHoras"
                class="w-full bg-surface-marketing border border-border-marketing rounded-lg px-3 py-2 font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                data-testid="input-limite-cancelacion"
              />
              <p class="text-xs text-muted-marketing">
                Plazo previo a la cita durante el cual el cliente puede cancelar y recibir reembolso automático.
              </p>
            </div>

            <!-- Ventana de Reserva Temporal -->
            <div class="p-4 rounded-xl bg-surface-marketing/40 border border-border-marketing space-y-2">
              <div class="flex items-center justify-between">
                <label for="ventanaTemporal" class="text-sm font-semibold text-ink-marketing">
                  Ventana de Bloqueo Temporal (Minutos)
                </label>
                <Clock class="w-4 h-4 text-muted-marketing" />
              </div>
              <input
                id="ventanaTemporal"
                type="number"
                min="1"
                v-model.number="form.ventanaReservaTemporalMinutos"
                class="w-full bg-surface-marketing border border-border-marketing rounded-lg px-3 py-2 font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                data-testid="input-ventana-temporal"
              />
              <p class="text-xs text-muted-marketing">
                Tiempo que se reserva el slot mientras el cliente completa el pago en Culqi antes de liberarlo.
              </p>
            </div>

          </div>
        </section>

        <!-- SECCIÓN 3: Política de Cancelación Tardía y Penalizaciones (T-073) -->
        <section class="bg-surface-marketing/60 border border-border-marketing rounded-2xl p-6 sm:p-8 space-y-6 backdrop-blur shadow-sm">
          <div class="flex items-center justify-between border-b border-border-marketing/60 pb-4">
            <div class="flex items-center gap-3">
              <div class="p-2 rounded-lg bg-accent/10 text-accent">
                <ShieldAlert class="w-5 h-5" />
              </div>
              <div>
                <h2 class="text-lg font-bold text-ink-marketing">Política de Cancelación Tardía</h2>
                <p class="text-xs text-muted-marketing">Reglas de penalización cuando el cliente cancela dentro de las {{ form.limiteCancelacionHoras }}h previas al servicio</p>
              </div>
            </div>
            <span class="text-xs px-2.5 py-1 rounded-full font-medium bg-accent/10 text-accent border border-accent/20">
              T-073
            </span>
          </div>

          <!-- Selector de Modo: Bloquear vs Permitir con Penalización -->
          <div class="space-y-4">
            <label class="text-sm font-semibold text-ink-marketing block">
              Comportamiento dentro de las {{ form.limiteCancelacionHoras }} horas previas a la cita
            </label>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <!-- Opción BLOQUEAR (Comportamiento por defecto / estricto) -->
              <div
                @click="form.accionCancelacionTardia = 'BLOQUEAR'"
                class="cursor-pointer p-4 rounded-xl border-2 transition-all"
                :class="form.accionCancelacionTardia === 'BLOQUEAR'
                  ? 'border-accent bg-accent/5 ring-1 ring-accent'
                  : 'border-border-marketing bg-surface-marketing/30 hover:border-border-marketing/80'"
                data-testid="opcion-cancelacion-bloquear"
              >
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <Ban class="w-5 h-5 text-accent" />
                    <span class="font-bold text-sm text-ink-marketing">Bloquear Cancelación (Por Defecto)</span>
                  </div>
                  <input
                    type="radio"
                    name="accionCancelacionTardia"
                    value="BLOQUEAR"
                    v-model="form.accionCancelacionTardia"
                    class="text-accent focus:ring-accent"
                  />
                </div>
                <p class="text-xs text-muted-marketing mt-2">
                  No permite la auto-cancelación directa en la app dentro de las {{ form.limiteCancelacionHoras }}h. El cliente debe contactar al administrador.
                </p>
              </div>

              <!-- Opción PERMITIR_CON_PENALIZACION -->
              <div
                @click="form.accionCancelacionTardia = 'PERMITIR_CON_PENALIZACION'"
                class="cursor-pointer p-4 rounded-xl border-2 transition-all"
                :class="form.accionCancelacionTardia === 'PERMITIR_CON_PENALIZACION'
                  ? 'border-accent bg-accent/5 ring-1 ring-accent'
                  : 'border-border-marketing bg-surface-marketing/30 hover:border-border-marketing/80'"
                data-testid="opcion-cancelacion-penalizacion"
              >
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <Receipt class="w-5 h-5 text-accent" />
                    <span class="font-bold text-sm text-ink-marketing">Permitir con Penalización</span>
                  </div>
                  <input
                    type="radio"
                    name="accionCancelacionTardia"
                    value="PERMITIR_CON_PENALIZACION"
                    v-model="form.accionCancelacionTardia"
                    class="text-accent focus:ring-accent"
                  />
                </div>
                <p class="text-xs text-muted-marketing mt-2">
                  Permite al cliente cancelar y liberar el cupo en el calendario, reteniendo una parte del abono y reembolsando el resto en Culqi.
                </p>
              </div>
            </div>
          </div>

          <!-- Opciones detalladas cuando está en PERMITIR_CON_PENALIZACION -->
          <div
            v-if="form.accionCancelacionTardia === 'PERMITIR_CON_PENALIZACION'"
            class="p-5 rounded-xl bg-surface-marketing/40 border border-border-marketing space-y-5"
            data-testid="seccion-detalle-penalizacion"
          >
            <!-- Tipo de Penalización: Porcentaje vs Monto Fijo -->
            <div class="space-y-3">
              <label class="text-sm font-semibold text-ink-marketing block">
                Modalidad de Retención
              </label>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  @click="form.tipoPenalizacionCancelacion = 'PORCENTAJE'"
                  class="cursor-pointer p-3.5 rounded-lg border transition-all flex items-center justify-between"
                  :class="form.tipoPenalizacionCancelacion === 'PORCENTAJE'
                    ? 'border-accent bg-accent/10 ring-1 ring-accent'
                    : 'border-border-marketing bg-surface-marketing/20 hover:border-border-marketing/80'"
                  data-testid="opcion-penalizacion-porcentaje"
                >
                  <div class="flex items-center gap-2">
                    <Percent class="w-4 h-4 text-accent" />
                    <span class="text-xs font-bold text-ink-marketing">Porcentaje del Abono (%)</span>
                  </div>
                  <input
                    type="radio"
                    name="tipoPenalizacionCancelacion"
                    value="PORCENTAJE"
                    v-model="form.tipoPenalizacionCancelacion"
                    class="text-accent focus:ring-accent"
                  />
                </div>

                <div
                  @click="form.tipoPenalizacionCancelacion = 'MONTO_FIJO'"
                  class="cursor-pointer p-3.5 rounded-lg border transition-all flex items-center justify-between"
                  :class="form.tipoPenalizacionCancelacion === 'MONTO_FIJO'
                    ? 'border-accent bg-accent/10 ring-1 ring-accent'
                    : 'border-border-marketing bg-surface-marketing/20 hover:border-border-marketing/80'"
                  data-testid="opcion-penalizacion-monto-fijo"
                >
                  <div class="flex items-center gap-2">
                    <DollarSign class="w-4 h-4 text-accent" />
                    <span class="text-xs font-bold text-ink-marketing">Monto Fijo en Soles (S/)</span>
                  </div>
                  <input
                    type="radio"
                    name="tipoPenalizacionCancelacion"
                    value="MONTO_FIJO"
                    v-model="form.tipoPenalizacionCancelacion"
                    class="text-accent focus:ring-accent"
                  />
                </div>
              </div>
            </div>

            <!-- Entrada de Porcentaje -->
            <div v-if="form.tipoPenalizacionCancelacion === 'PORCENTAJE'" class="space-y-3">
              <div class="flex items-center justify-between">
                <label for="porcentajePenalizacion" class="text-sm font-semibold text-ink-marketing">
                  Porcentaje Retenido por la Barbería
                </label>
                <span class="text-lg font-bold text-accent">{{ form.porcentajePenalizacionCancelacion }}%</span>
              </div>

              <div class="flex items-center gap-4">
                <input
                  id="porcentajePenalizacionSlider"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  v-model.number="form.porcentajePenalizacionCancelacion"
                  class="w-full accent-accent cursor-pointer"
                />
                <div class="flex items-center gap-2 flex-shrink-0">
                  <input
                    id="porcentajePenalizacion"
                    type="number"
                    min="0"
                    max="100"
                    v-model.number="form.porcentajePenalizacionCancelacion"
                    class="w-20 bg-surface-marketing border border-border-marketing rounded-lg px-2.5 py-1.5 text-center font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                    data-testid="input-porcentaje-penalizacion"
                  />
                  <span class="text-sm font-bold text-muted-marketing select-none">%</span>
                </div>
              </div>

              <!-- Presets Rápidos -->
              <div class="flex flex-wrap gap-2 pt-1">
                <span class="text-xs text-muted-marketing self-center mr-1">Presets:</span>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionPct(20)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajePenalizacionCancelacion === 20 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  20%
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionPct(30)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajePenalizacionCancelacion === 30 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  30%
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionPct(50)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajePenalizacionCancelacion === 50 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  50%
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionPct(75)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajePenalizacionCancelacion === 75 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  75%
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionPct(100)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.porcentajePenalizacionCancelacion === 100 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  100% (Retención Total)
                </button>
              </div>
            </div>

            <!-- Entrada de Monto Fijo -->
            <div v-else class="space-y-3">
              <label for="montoFijoPenalizacion" class="block text-sm font-semibold text-ink-marketing">
                Monto Fijo Retenido por Reserva (Soles)
              </label>
              <div class="relative max-w-xs">
                <span class="absolute left-3 top-2 text-muted-marketing text-sm font-bold">S/</span>
                <input
                  id="montoFijoPenalizacion"
                  type="number"
                  min="0"
                  step="0.50"
                  v-model.number="form.montoFijoPenalizacionCancelacion"
                  placeholder="15.00"
                  class="w-full bg-surface-marketing border border-border-marketing rounded-lg pl-9 pr-3 py-2 font-semibold text-ink-marketing focus:outline-none focus:ring-2 focus:ring-accent/40"
                  data-testid="input-monto-fijo-penalizacion"
                />
              </div>

              <!-- Presets Rápidos -->
              <div class="flex flex-wrap gap-2 pt-1">
                <span class="text-xs text-muted-marketing self-center mr-1">Presets:</span>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionFijo(10)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.montoFijoPenalizacionCancelacion === 10 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  S/ 10.00
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionFijo(15)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.montoFijoPenalizacionCancelacion === 15 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  S/ 15.00
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionFijo(20)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.montoFijoPenalizacionCancelacion === 20 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  S/ 20.00
                </button>
                <button
                  type="button"
                  @click="seleccionarPresetPenalizacionFijo(30)"
                  class="px-2.5 py-1 text-xs rounded-md border border-border-marketing hover:border-accent hover:text-accent font-medium transition-colors"
                  :class="form.montoFijoPenalizacionCancelacion === 30 ? 'bg-accent/15 text-accent border-accent' : 'text-muted-marketing'"
                >
                  S/ 30.00
                </button>
              </div>
              <p class="text-xs text-muted-marketing">
                Tope de seguridad: Si el abono pagado es menor o igual al monto fijo, se retiene el 100% y se devuelve S/ 0.00 sin cargos adicionales al cliente.
              </p>
            </div>

            <!-- Regla de Redondeo Nota Informativa -->
            <div class="flex items-start gap-2.5 p-3 rounded-lg bg-accent/5 border border-accent/20 text-xs text-muted-marketing">
              <HelpCircle class="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
              <div>
                <span class="font-bold text-ink-marketing">Regla de Redondeo Pro-Barbería:</span>
                En devoluciones porcentuales con fracciones de Sol, el importe a reembolsar al cliente se redondea hacia abajo al entero (ej. S/ 23.80 &rarr; S/ 23.00 devueltos) reteniendo la fracción a favor del negocio.
              </div>
            </div>

            <!-- Simulador Interactivo de Penalización en Vivo -->
            <div class="mt-3 pt-3 border-t border-border-marketing/60 bg-bg-marketing/60 rounded-xl p-4 space-y-3">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <Calculator class="w-4 h-4 text-accent" />
                  <span class="text-xs font-bold uppercase tracking-wider text-accent">Simulador de Cancelación Tardía</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-xs text-muted-marketing">Abono pagado:</span>
                  <div class="relative w-24">
                    <span class="absolute left-2 top-1 text-xs text-muted-marketing">S/</span>
                    <input
                      type="number"
                      v-model.number="abonoSimuladorPenalizacion"
                      min="1"
                      step="5"
                      class="w-full bg-surface-marketing border border-border-marketing rounded px-2 pl-6 py-0.5 text-xs font-bold text-right"
                    />
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div class="p-2.5 rounded-lg bg-surface-marketing border border-border-marketing">
                  <span class="text-[11px] text-muted-marketing block">Abono Inicial Pagado</span>
                  <span class="text-sm font-bold text-ink-marketing">S/ {{ Number(abonoSimuladorPenalizacion || 0).toFixed(2) }}</span>
                </div>
                <div class="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30">
                  <span class="text-[11px] text-rose-400 block">Retenido (Penalización Barbero)</span>
                  <span class="text-sm font-bold text-rose-400">S/ {{ calculoPenalizacionSimulado.montoRetenido.toFixed(2) }}</span>
                  <span class="text-[10px] text-muted-marketing block">({{ calculoPenalizacionSimulado.pctEfectivoRetencion }}% retenido)</span>
                </div>
                <div class="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                  <span class="text-[11px] text-emerald-400 block">Reembolso Neto al Cliente</span>
                  <span class="text-sm font-bold text-emerald-400">S/ {{ calculoPenalizacionSimulado.montoReembolso.toFixed(2) }}</span>
                  <span class="text-[10px] text-muted-marketing block">Vía Culqi / Yape automático</span>
                </div>
              </div>
            </div>

          </div>
        </section>

        <!-- SECCIÓN 4: Opciones Operativas y Reserva Manual -->
        <section class="bg-surface-marketing/60 border border-border-marketing rounded-2xl p-6 sm:p-8 space-y-6 backdrop-blur shadow-sm">
          <div class="flex items-center justify-between border-b border-border-marketing/60 pb-4">
            <div class="flex items-center gap-3">
              <div class="p-2 rounded-lg bg-accent/10 text-accent">
                <Sparkles class="w-5 h-5" />
              </div>
              <div>
                <h2 class="text-lg font-bold text-ink-marketing">Opciones Operativas</h2>
                <p class="text-xs text-muted-marketing">Permisos y reglas especiales de operación en el salón</p>
              </div>
            </div>
          </div>

          <!-- Switch Pago en Local para Reserva Manual -->
          <div class="flex items-center justify-between p-4 rounded-xl bg-surface-marketing/40 border border-border-marketing">
            <div class="space-y-1 pr-4">
              <span class="text-sm font-semibold text-ink-marketing block">
                Permitir Pago en Local en Reservas Manuales
              </span>
              <p class="text-xs text-muted-marketing">
                Permite al administrador o cajero registrar citas directas por teléfono o presencialmente marcando pago en local sin exigir pasarela Culqi.
              </p>
            </div>

            <button
              type="button"
              @click="form.permitirPagoEnLocalReservaManual = !form.permitirPagoEnLocalReservaManual"
              class="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none"
              :class="form.permitirPagoEnLocalReservaManual ? 'bg-accent' : 'bg-border-marketing'"
              data-testid="toggle-pago-local-manual"
            >
              <span
                class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-bg-marketing shadow ring-0 transition duration-200 ease-in-out"
                :class="form.permitirPagoEnLocalReservaManual ? 'translate-x-5' : 'translate-x-0'"
              />
            </button>
          </div>
        </section>

        <!-- Sección: Comisión para Barberos -->
        <section class="rounded-2xl border border-border-marketing bg-surface-marketing/60 p-6 space-y-6">
          <div class="border-b border-border-marketing/60 pb-4">
            <h2 class="text-lg font-display font-bold text-ink-marketing">
              Comisión para Barberos
            </h2>
            <p class="text-xs text-muted-marketing mt-1">
              Define cuánto gana cada barbero por sus citas completadas/confirmadas (por porcentaje del servicio o monto fijo en soles). Por defecto inicia en 0.
            </p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              @click="form.tipoComisionBarbero = 'PORCENTAJE'"
              class="p-4 rounded-xl border text-left transition-all cursor-pointer"
              :class="form.tipoComisionBarbero === 'PORCENTAJE' ? 'border-accent bg-accent/10' : 'border-border-marketing bg-bg-marketing/50 hover:bg-white/5'"
            >
              <span class="text-sm font-bold text-ink-marketing block">Porcentaje (%)</span>
              <span class="text-xs text-muted-marketing">Ej. 40% del precio de cada cita realizada.</span>
            </button>

            <button
              type="button"
              @click="form.tipoComisionBarbero = 'MONTO_FIJO'"
              class="p-4 rounded-xl border text-left transition-all cursor-pointer"
              :class="form.tipoComisionBarbero === 'MONTO_FIJO' ? 'border-accent bg-accent/10' : 'border-border-marketing bg-bg-marketing/50 hover:bg-white/5'"
            >
              <span class="text-sm font-bold text-ink-marketing block">Monto Fijo (S/)</span>
              <span class="text-xs text-muted-marketing">Ej. S/ 15.00 fijos por cada cita atendida.</span>
            </button>
          </div>

          <div v-if="form.tipoComisionBarbero === 'PORCENTAJE'" class="space-y-2 max-w-xs">
            <label class="text-xs font-semibold text-ink-marketing block">Porcentaje de comisión (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              v-model.number="form.porcentajeComisionBarbero"
              class="w-full rounded-lg border border-border-marketing bg-bg-marketing px-3 py-2 text-sm text-ink-marketing font-mono focus:outline-none focus:border-accent"
            />
          </div>

          <div v-else class="space-y-2 max-w-xs">
            <label class="text-xs font-semibold text-ink-marketing block">Monto fijo por cita (S/)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              v-model.number="form.montoFijoComisionBarbero"
              class="w-full rounded-lg border border-border-marketing bg-bg-marketing px-3 py-2 text-sm text-ink-marketing font-mono focus:outline-none focus:border-accent"
            />
          </div>
        </section>

        <!-- Botones de Acción al pie -->
        <div class="flex items-center justify-end gap-3 pt-4">
          <button
            type="button"
            @click="restaurarCambios"
            :disabled="!hayCambios || guardando || cargando"
            class="px-5 py-2.5 text-sm font-medium rounded-lg border border-border-marketing text-ink-marketing hover:bg-surface-marketing/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Deshacer Cambios
          </button>

          <button
            type="submit"
            :disabled="!hayCambios || guardando || cargando"
            class="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg bg-accent text-bg-marketing hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-accent/15 transition-all"
          >
            <Save class="w-4 h-4" />
            <span>{{ guardando ? 'Guardando...' : 'Guardar Configuración' }}</span>
          </button>
        </div>

      </form>

    </div>
  </AdminLayout>
</template>
