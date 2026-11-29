<script setup lang="ts">
import { ref } from 'vue';
import type { DesgloseCancelacionDto } from '@barberia-sodix/shared';

interface Props {
  abierto: boolean;
  reservaId: string;
  servicioNombre: string;
  peluqueroNombre: string;
  fechaHoraFormateada: string;
  montoAbono?: number | string;
  pagoAprobado?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  montoAbono: 0,
  pagoAprobado: false,
});

const emit = defineEmits<{
  (e: 'cerrar'): void;
  (e: 'confirmada'): void;
}>();

const procesando = ref(false);
const errorMensaje = ref<string | null>(null);
const canceladoExitoso = ref(false);
const infoDesglose = ref<DesgloseCancelacionDto | null>(null);
const infoReembolso = ref<{
  tipo?: 'ANULACION' | 'DEVOLUCION';
  monto?: number;
} | null>(null);

async function confirmarCancelacion() {
  if (procesando.value || canceladoExitoso.value) return;
  procesando.value = true;
  errorMensaje.value = null;

  try {
    const res = await fetch(`/api/reservas/${props.reservaId}/cancelar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      if (res.status === 400 && data?.error?.code === 'FUERA_DE_PLAZO_CANCELACION') {
        throw new Error('El plazo límite para cancelar ha expirado. Por favor, comunícate directamente con la administración del local.');
      }
      throw new Error(data?.error?.message || data?.message || 'No se pudo procesar la cancelación.');
    }

    const data = await res.json().catch(() => null);
    if (data?.desglose) {
      infoDesglose.value = data.desglose;
    }
    if (data?.reembolso) {
      infoReembolso.value = {
        tipo: data.reembolso.tipo || 'ANULACION',
        monto: Number(data.reembolso.montoAbonoReembolsado) || Number(props.montoAbono),
      };
    }

    canceladoExitoso.value = true;
    emit('confirmada');
  } catch (err: any) {
    errorMensaje.value = err.message || 'Error al cancelar la cita';
  } finally {
    procesando.value = false;
  }
}

function cerrarModal() {
  canceladoExitoso.value = false;
  infoDesglose.value = null;
  infoReembolso.value = null;
  emit('cerrar');
}
</script>

<template>
  <div
    v-if="abierto"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
    data-testid="modal-cancelar-reserva"
  >
    <div
      class="bg-surface-marketing border border-border-marketing/80 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative space-y-6 text-ink-marketing max-h-[90vh] overflow-y-auto"
      @click.stop
    >
      <!-- VISTA 1: CONFIRMACIÓN EXITOSA TRAS CANCELAR -->
      <div v-if="canceladoExitoso" class="space-y-6 text-center py-2" data-testid="exito-cancelacion">
        <div class="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto shadow-lg shadow-emerald-500/10">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <div class="space-y-2">
          <h3 class="font-display text-2xl text-ink-marketing tracking-wide uppercase font-bold">
            {{ infoReembolso?.tipo === 'ANULACION' ? '¡Cita y Cobro Anulados!' : '¡Cita cancelada con éxito!' }}
          </h3>
          <p class="text-sm text-muted-marketing leading-relaxed">
            Tu horario ha sido liberado en nuestro sistema.
          </p>
        </div>

        <!-- Si hubo penalización tardía con retención -->
        <div
          v-if="infoDesglose && infoDesglose.montoRetenido > 0"
          class="bg-surface-marketing/80 border border-amber-500/30 rounded-xl p-4 text-xs text-left space-y-2.5"
          data-testid="desglose-penalizacion-exito"
        >
          <div class="flex items-center gap-2 font-bold text-amber-300">
            <svg class="w-4 h-4 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Cancelación con Penalización Tardía</span>
          </div>

          <div class="space-y-1.5 pt-1 border-t border-border-marketing/60">
            <div class="flex justify-between">
              <span class="text-muted-marketing">Abono pagado original:</span>
              <span class="font-semibold text-ink-marketing">S/ {{ infoDesglose.montoAbonado.toFixed(2) }}</span>
            </div>
            <div class="flex justify-between text-rose-400 font-semibold">
              <span>Retención por penalización:</span>
              <span>- S/ {{ infoDesglose.montoRetenido.toFixed(2) }}</span>
            </div>
            <div class="flex justify-between text-emerald-400 font-bold text-sm pt-1 border-t border-border-marketing/60">
              <span>Reembolso procesado:</span>
              <span>S/ {{ infoDesglose.montoReembolsado.toFixed(2) }}</span>
            </div>
          </div>

          <p v-if="infoDesglose.montoReembolsado > 0" class="text-[11px] text-muted-marketing pt-1">
            El importe de <strong>S/ {{ infoDesglose.montoReembolsado.toFixed(2) }}</strong> ha sido enviado a tu tarjeta o cuenta bancaria.
          </p>
          <p v-else class="text-[11px] text-muted-marketing pt-1">
            Se retuvo el 100% del abono pagado por cancelación tardía. No se te efectuará ningún cobro extra.
          </p>
        </div>

        <!-- Si fue ANULACIÓN 100% (Mismo día) -->
        <div
          v-else-if="pagoAprobado && Number(montoAbono) > 0 && infoReembolso?.tipo === 'ANULACION'"
          class="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-xs text-emerald-300 text-left space-y-1.5"
          data-testid="detalle-anulacion-exito"
        >
          <div class="flex items-center gap-2 font-bold text-emerald-200">
            <svg class="w-4 h-4 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Anulación directa sin cobro (100% libre)</span>
          </div>
          <p class="text-emerald-300/90 leading-relaxed">
            Tu cita fue cancelada a tiempo. La retención de fondos por <strong>S/ {{ Number(montoAbono).toFixed(2) }}</strong> fue liberada; no se te aplicará ningún cobro en tu estado de cuenta.
          </p>
          <p class="text-[11px] text-emerald-400/80 pt-1 border-t border-emerald-500/20">
            Tu banco desbloqueará el saldo retenido automáticamente en las próximas horas.
          </p>
        </div>

        <!-- Si fue DEVOLUCIÓN 100% (Días posteriores) -->
        <div
          v-else-if="pagoAprobado && Number(montoAbono) > 0"
          class="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-xs text-emerald-300 text-left space-y-1.5"
          data-testid="detalle-reembolso-exito"
        >
          <div class="flex items-center gap-2 font-bold text-emerald-200">
            <svg class="w-4 h-4 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Reembolso íntegro emitido a tu tarjeta</span>
          </div>
          <p class="text-emerald-300/90 leading-relaxed">
            Hemos devuelto el 100% de tu abono por <strong>S/ {{ Number(montoAbono).toFixed(2) }}</strong> directamente a la tarjeta con la que pagaste.
          </p>
          <p class="text-[11px] text-emerald-400/80 pt-1 border-t border-emerald-500/20">
            La devolución se verá reflejada en tu estado de cuenta en 3 a 15 días hábiles según las políticas de tu banco.
          </p>
        </div>

        <button
          type="button"
          @click="cerrarModal"
          class="w-full py-3 rounded-xl text-sm font-bold bg-accent text-bg-marketing hover:bg-accent/90 transition-all shadow-lg shadow-accent/20 cursor-pointer"
          data-testid="btn-entendido-cancelar"
        >
          Entendido
        </button>
      </div>

      <!-- VISTA 2: PREGUNTA DE CANCELACIÓN INICIAL -->
      <template v-else>
        <!-- Encabezado con Icono de Advertencia -->
        <div class="flex items-start gap-4">
          <div class="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </div>

          <div>
            <h3 class="font-display text-2xl text-ink-marketing tracking-wider uppercase font-bold">
              ¿Cancelar tu cita?
            </h3>
            <p class="text-xs text-muted-marketing mt-1">
              Esta acción liberará tu horario y anulará la reserva en el sistema.
            </p>
          </div>
        </div>

        <!-- Detalle de la Cita -->
        <div class="bg-bg-marketing/60 border border-border-marketing/50 rounded-xl p-4 text-xs space-y-2">
          <div class="flex justify-between">
            <span class="text-muted-marketing">Servicio:</span>
            <span class="font-bold text-ink-marketing">{{ servicioNombre }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-marketing">Estilista:</span>
            <span class="font-semibold text-ink-marketing">{{ peluqueroNombre }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-marketing">Fecha y hora:</span>
            <span class="font-bold text-accent">{{ fechaHoraFormateada }}</span>
          </div>
        </div>

        <!-- Alerta de Excepción por Emergencia Comprobable -->
        <div class="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 flex items-start gap-3 text-xs text-amber-300" data-testid="alerta-emergencia-excepcion">
          <svg class="w-5 h-5 text-amber-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div class="space-y-1">
            <p class="font-bold text-amber-200">¿Tienes una emergencia médica o caso imprevisto de fuerza mayor?</p>
            <p class="text-amber-300/90 leading-relaxed">
              Si requieres una excepción con devolución íntegra al 100%, <strong>comunícate directamente con la administración del local</strong> antes de cancelar tu cita en esta pantalla.
            </p>
          </div>
        </div>

        <!-- Información de Reembolso / Política de Cancelación (RN-14) -->
        <div
          v-if="pagoAprobado && Number(montoAbono) > 0"
          class="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3.5 flex items-start gap-3 text-xs text-emerald-300"
          data-testid="info-reembolso"
        >
          <svg class="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p class="font-bold text-emerald-200">Reembolso según política de cancelación</p>
            <p class="text-emerald-300/90 mt-0.5 leading-relaxed">
              Abono pagado: <strong>S/ {{ Number(montoAbono).toFixed(2) }}</strong>. Se procesará la anulación/reembolso a tu medio de pago original aplicando las condiciones de cancelación del local.
            </p>
          </div>
        </div>

        <!-- Alerta de Error -->
        <div
          v-if="errorMensaje"
          class="bg-rose-500/15 border border-rose-500/40 rounded-xl p-3 text-xs text-rose-200 flex items-start gap-2"
          data-testid="error-cancelacion"
        >
          <svg class="w-4 h-4 text-rose-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{{ errorMensaje }}</span>
        </div>

        <!-- Botones de Acción -->
        <div class="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            :disabled="procesando"
            @click="emit('cerrar')"
            class="px-5 py-2.5 rounded-xl text-sm font-semibold border border-border-marketing bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing transition-colors cursor-pointer"
            data-testid="btn-modal-cerrar"
          >
            Mantener Cita
          </button>

          <button
            type="button"
            :disabled="procesando"
            @click="confirmarCancelacion"
            class="px-5 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-lg shadow-rose-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            data-testid="btn-modal-confirmar-cancelar"
          >
            <svg
              v-if="procesando"
              class="animate-spin -ml-1 mr-1.5 h-4 w-4 text-white"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
            </svg>
            <span>{{ procesando ? 'Cancelando...' : 'Sí, cancelar cita' }}</span>
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
