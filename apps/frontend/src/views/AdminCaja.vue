<template>
  <AdminLayout>
    <div class="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 w-full">
      <!-- Encabezado -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div>
          <h1 class="font-display text-2xl sm:text-3xl tracking-wide text-ink-marketing font-bold uppercase flex items-center gap-2.5">
            <Wallet class="w-7 h-7 text-accent" />
            <span>Caja Diaria</span>
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Control de ingresos reales (web y local), desglose por medio de pago y saldos pendientes por cobrar.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            @click="irAHoy"
            class="px-3.5 py-2 rounded-xl text-xs font-bold border border-border-marketing bg-surface-marketing text-ink-marketing hover:bg-white/5 cursor-pointer"
          >
            Hoy
          </button>
          <input
            type="date"
            v-model="fechaSeleccionada"
            @change="cargarCaja"
            class="bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing font-mono focus:outline-none focus:border-accent"
          />
          <button
            type="button"
            @click="cargarCaja"
            :disabled="cargando"
            class="px-4 py-2 rounded-xl bg-accent text-bg-marketing font-bold text-xs hover:bg-accent/90 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': cargando }" />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      <!-- Error -->
      <div v-if="error" class="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        {{ error }}
      </div>

      <!-- KPIs -->
      <div v-if="caja" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-5 space-y-1.5">
          <span class="text-[11px] font-bold uppercase tracking-wider text-muted-marketing">Neto en Caja ({{ caja.fecha }})</span>
          <p class="font-display text-3xl font-bold text-accent">
            S/ {{ caja.resumen.netoCaja.toFixed(2) }}
          </p>
          <p class="text-[11px] text-muted-marketing">
            Ingresos: S/ {{ caja.resumen.totalIngresos.toFixed(2) }} · Reembolsos: S/ {{ caja.resumen.totalReembolsos.toFixed(2) }}
          </p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-5 space-y-1.5">
          <span class="text-[11px] font-bold uppercase tracking-wider text-muted-marketing flex items-center gap-1.5">
            <Banknote class="w-3.5 h-3.5 text-emerald-400" /> Efectivo
          </span>
          <p class="font-display text-3xl font-bold text-emerald-400">
            S/ {{ caja.resumen.porMedioPago.EFECTIVO.toFixed(2) }}
          </p>
          <p class="text-[11px] text-muted-marketing">Cobrado en efectivo en barbería</p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-5 space-y-1.5">
          <span class="text-[11px] font-bold uppercase tracking-wider text-muted-marketing flex items-center gap-1.5">
            <Smartphone class="w-3.5 h-3.5 text-purple-400" /> Yape &amp; Tarjeta
          </span>
          <div class="flex items-baseline gap-4">
            <div>
              <span class="text-[10px] text-muted-marketing block">Yape</span>
              <span class="font-display text-xl font-bold text-purple-300">S/ {{ caja.resumen.porMedioPago.YAPE.toFixed(2) }}</span>
            </div>
            <div>
              <span class="text-[10px] text-muted-marketing block">Tarjeta</span>
              <span class="font-display text-xl font-bold text-sky-300">S/ {{ caja.resumen.porMedioPago.TARJETA.toFixed(2) }}</span>
            </div>
          </div>
          <p class="text-[11px] text-muted-marketing">Web (Culqi) + POS/Yape en local</p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-5 space-y-1.5">
          <span class="text-[11px] font-bold uppercase tracking-wider text-muted-marketing flex items-center gap-1.5">
            <Clock class="w-3.5 h-3.5 text-amber-400" /> Por Cobrar Hoy
          </span>
          <p class="font-display text-3xl font-bold text-amber-300">
            S/ {{ caja.resumen.totalPorCobrarHoy.toFixed(2) }}
          </p>
          <p class="text-[11px] text-muted-marketing">
            {{ caja.pendientesCobro.length }} cita(s) con saldo pendiente
          </p>
        </div>
      </div>

      <!-- Citas del día con saldo pendiente -->
      <section v-if="caja && caja.pendientesCobro.length > 0" class="bg-surface-marketing border border-amber-500/30 rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-border-marketing/60 flex items-center justify-between bg-amber-500/5">
          <div>
            <h2 class="text-sm font-bold text-amber-300 uppercase tracking-wider">Citas del día pendientes de cobro</h2>
            <p class="text-xs text-muted-marketing">Citas confirmadas que pagarán al llegar o deben saldo restante.</p>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-bg-marketing/60 text-muted-marketing uppercase text-[10px] tracking-wider">
              <tr>
                <th class="py-3 px-4">Hora</th>
                <th class="py-3 px-4">Cliente</th>
                <th class="py-3 px-4">Servicio / Barbero</th>
                <th class="py-3 px-4">Total</th>
                <th class="py-3 px-4">Abonado</th>
                <th class="py-3 px-4">Saldo</th>
                <th class="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-marketing/40">
              <tr v-for="p in caja.pendientesCobro" :key="p.reservaId" class="hover:bg-white/[0.02]">
                <td class="py-3 px-4 font-mono font-bold text-ink-marketing">{{ formatearHoraLima(p.fechaHoraInicio) }}</td>
                <td class="py-3 px-4">
                  <p class="font-bold text-ink-marketing">{{ p.clienteNombre }}</p>
                  <p v-if="p.clienteTelefono" class="text-[11px] text-muted-marketing">{{ p.clienteTelefono }}</p>
                </td>
                <td class="py-3 px-4">
                  <p class="text-ink-marketing">{{ p.servicioNombre }}</p>
                  <p class="text-[11px] text-muted-marketing">{{ p.peluqueroNombre }}</p>
                </td>
                <td class="py-3 px-4 font-mono">S/ {{ p.precioTotal.toFixed(2) }}</td>
                <td class="py-3 px-4 font-mono text-muted-marketing">S/ {{ p.montoAbonado.toFixed(2) }}</td>
                <td class="py-3 px-4 font-mono font-bold text-amber-300">S/ {{ p.saldoPendiente.toFixed(2) }}</td>
                <td class="py-3 px-4 text-right">
                  <button
                    type="button"
                    @click="abrirModalCobro(p)"
                    class="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 font-bold text-xs cursor-pointer"
                  >
                    Registrar cobro
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Movimientos del día -->
      <section class="bg-surface-marketing border border-border-marketing rounded-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-border-marketing/60 flex items-center justify-between">
          <div>
            <h2 class="text-sm font-bold text-ink-marketing uppercase tracking-wider">Movimientos de Caja</h2>
            <p class="text-xs text-muted-marketing">Todos los ingresos web (Culqi), cobros en local y reembolsos del día.</p>
          </div>
          <span v-if="caja" class="text-xs text-muted-marketing font-mono">{{ caja.movimientos.length }} movimiento(s)</span>
        </div>

        <div v-if="cargando && !caja" class="p-10 text-center text-sm text-muted-marketing">
          Cargando movimientos de caja...
        </div>

        <div v-else-if="caja && caja.movimientos.length === 0" class="p-10 text-center text-sm text-muted-marketing">
          No hay movimientos registrados para esta fecha.
        </div>

        <div v-else-if="caja" class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-bg-marketing/60 text-muted-marketing uppercase text-[10px] tracking-wider">
              <tr>
                <th class="py-3 px-4">Hora</th>
                <th class="py-3 px-4">Cliente</th>
                <th class="py-3 px-4">Servicio / Barbero</th>
                <th class="py-3 px-4">Origen</th>
                <th class="py-3 px-4">Medio</th>
                <th class="py-3 px-4">Tipo</th>
                <th class="py-3 px-4 text-right">Monto</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-marketing/40">
              <tr v-for="m in caja.movimientos" :key="m.id" class="hover:bg-white/[0.02]">
                <td class="py-3 px-4 font-mono text-muted-marketing">{{ formatearHoraLima(m.createdAt) }}</td>
                <td class="py-3 px-4 font-bold text-ink-marketing">{{ m.clienteNombre }}</td>
                <td class="py-3 px-4">
                  <p class="text-ink-marketing">{{ m.servicioNombre }}</p>
                  <p class="text-[11px] text-muted-marketing">{{ m.peluqueroNombre }}</p>
                </td>
                <td class="py-3 px-4">
                  <span
                    class="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                    :class="m.origen === 'WEB' ? 'bg-sky-500/10 text-sky-300 border-sky-500/30' : 'bg-accent/10 text-accent border-accent/30'"
                  >
                    {{ m.origen }}
                  </span>
                </td>
                <td class="py-3 px-4 font-bold">{{ m.medioPago }}</td>
                <td class="py-3 px-4">
                  <span
                    class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                    :class="m.tipo === 'INGRESO' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'"
                  >
                    {{ m.tipo }}
                  </span>
                </td>
                <td
                  class="py-3 px-4 text-right font-mono font-bold"
                  :class="m.tipo === 'INGRESO' ? 'text-emerald-400' : 'text-rose-400'"
                >
                  {{ m.tipo === 'INGRESO' ? '+' : '-' }}S/ {{ m.monto.toFixed(2) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- Modal: Registrar Cobro en Local -->
    <div
      v-if="itemCobroSeleccionado"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div class="bg-surface-marketing border border-border-marketing rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div class="flex items-start justify-between">
          <div>
            <h3 class="font-display text-lg font-bold text-ink-marketing">Registrar Cobro en Local</h3>
            <p class="text-xs text-muted-marketing mt-0.5">
              {{ itemCobroSeleccionado.clienteNombre }} · {{ itemCobroSeleccionado.servicioNombre }}
            </p>
          </div>
          <button
            type="button"
            @click="itemCobroSeleccionado = null"
            class="text-muted-marketing hover:text-ink-marketing cursor-pointer"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="p-4 rounded-xl bg-bg-marketing border border-border-marketing/80 flex items-center justify-between">
          <span class="text-xs text-muted-marketing font-bold uppercase">Saldo a cobrar:</span>
          <span class="font-display text-2xl font-bold text-accent">S/ {{ itemCobroSeleccionado.saldoPendiente.toFixed(2) }}</span>
        </div>

        <div class="space-y-2">
          <label class="text-xs font-bold text-ink-marketing block">Medio de pago recibido en barbería</label>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="medio in (['EFECTIVO', 'YAPE', 'TARJETA'] as const)"
              :key="medio"
              type="button"
              @click="medioCobroForm = medio"
              class="py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer"
              :class="medioCobroForm === medio ? 'bg-accent text-bg-marketing border-accent' : 'bg-bg-marketing text-ink-marketing border-border-marketing hover:bg-white/5'"
            >
              {{ medio }}
            </button>
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-bold text-ink-marketing block">Nota (opcional)</label>
          <input
            v-model="notaCobroForm"
            type="text"
            placeholder="Ej. Pagado en caja al finalizar corte"
            class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent"
          />
        </div>

        <div v-if="errorCobro" class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {{ errorCobro }}
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            @click="itemCobroSeleccionado = null"
            class="px-4 py-2 rounded-xl text-xs font-bold bg-bg-marketing border border-border-marketing text-ink-marketing cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            @click="confirmarCobroLocal"
            :disabled="guardandoCobro"
            class="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-bg-marketing disabled:opacity-50 cursor-pointer"
          >
            {{ guardandoCobro ? 'Guardando...' : 'Confirmar Cobro' }}
          </button>
        </div>
      </div>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Wallet, RefreshCw, Banknote, Smartphone, Clock, X } from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import type {
  CajaDiariaResponse,
  PendienteCobroCajaDto,
  MedioPagoCaja,
} from '@barberia-sodix/shared';

function obtenerFechaHoyLima(): string {
  return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function formatearHoraLima(iso: string): string {
  const lima = new Date(new Date(iso).getTime() - 5 * 60 * 60 * 1000);
  return lima.toISOString().slice(11, 16);
}

const fechaSeleccionada = ref(obtenerFechaHoyLima());
const cargando = ref(false);
const error = ref<string | null>(null);
const caja = ref<CajaDiariaResponse | null>(null);

const itemCobroSeleccionado = ref<PendienteCobroCajaDto | null>(null);
const medioCobroForm = ref<MedioPagoCaja>('EFECTIVO');
const notaCobroForm = ref('');
const guardandoCobro = ref(false);
const errorCobro = ref('');

async function cargarCaja() {
  cargando.value = true;
  error.value = null;
  try {
    const res = await fetch(`/api/admin/caja?fecha=${encodeURIComponent(fechaSeleccionada.value)}`);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al cargar la caja diaria.');
    }
    caja.value = data;
  } catch (err: any) {
    error.value = err?.message || 'No se pudo cargar la caja diaria.';
  } finally {
    cargando.value = false;
  }
}

function irAHoy() {
  fechaSeleccionada.value = obtenerFechaHoyLima();
  cargarCaja();
}

function abrirModalCobro(item: PendienteCobroCajaDto) {
  itemCobroSeleccionado.value = item;
  medioCobroForm.value = 'EFECTIVO';
  notaCobroForm.value = '';
  errorCobro.value = '';
}

async function confirmarCobroLocal() {
  if (!itemCobroSeleccionado.value) return;
  guardandoCobro.value = true;
  errorCobro.value = '';
  try {
    const res = await fetch(`/api/admin/reservas/${itemCobroSeleccionado.value.reservaId}/cobrar-local`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        medioPago: medioCobroForm.value,
        nota: notaCobroForm.value.trim() || undefined,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo registrar el cobro.');
    }
    itemCobroSeleccionado.value = null;
    await cargarCaja();
  } catch (err: any) {
    errorCobro.value = err?.message || 'Error al registrar el cobro.';
  } finally {
    guardandoCobro.value = false;
  }
}

onMounted(() => {
  cargarCaja();
});
</script>
