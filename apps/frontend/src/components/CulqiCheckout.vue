<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useTenantStore } from '../stores/tenant';

let tenantStore: any = null;
try {
  tenantStore = useTenantStore();
} catch {
  tenantStore = null;
}

interface Props {
  montoAbono: number | string;
  saldoPendiente?: number | string;
  precioTotal?: number | string;
  descripcion?: string;
  reservaId?: string;
  moneda?: string;
  publicKey?: string;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  saldoPendiente: 0,
  precioTotal: 0,
  descripcion: 'Reserva en Barbería Sodix',
  moneda: 'PEN',
  loading: false,
});

const emit = defineEmits<{
  (e: 'token', token: { id: string; raw?: any }): void;
  (e: 'error', message: string): void;
}>();

const procesandoInterno = ref(false);
const errorMensaje = ref<string | null>(null);

const estaProcesando = computed(() => procesandoInterno.value || props.loading);

const abonoNumero = computed(() => Number(props.montoAbono) || 0);
const saldoNumero = computed(() => Number(props.saldoPendiente) || 0);
const precioTotalNumero = computed(
  () => Number(props.precioTotal) || abonoNumero.value + saldoNumero.value,
);

const culqiPublicKey = computed(() => {
  return (
    props.publicKey ||
    tenantStore?.culqiPublicKey ||
    (import.meta.env?.VITE_CULQI_PUBLIC_KEY as string) ||
    (import.meta.env?.CULQI_PUBLIC_KEY as string) ||
    'pk_test_xN1Eoj2WZROV6dw3'
  );
});

// Cargar script de Culqi Checkout dinámicamente si no existe
function cargarScriptCulqi(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return resolve();
    if ((window as any).Culqi) {
      return resolve();
    }
    const scriptExistente = document.getElementById('culqi-js');
    if (scriptExistente) {
      return resolve();
    }
    const script = document.createElement('script');
    script.id = 'culqi-js';
    script.src = 'https://checkout.culqi.com/js/v4';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No se pudo cargar la pasarela de pago Culqi'));
    document.head.appendChild(script);
  });
}

onMounted(async () => {
  // Configurar listener global de Culqi inmediatamente
  if (typeof window !== 'undefined') {
    (window as any).culqi = () => {
      const Culqi = (window as any).Culqi;
      if (Culqi?.token) {
        const token = Culqi.token;
        try {
          Culqi.close();
        } catch (e) {
          // Si ya estuviera cerrado, ignorar
        }
        emit('token', { id: token.id, raw: token });
      } else if (Culqi?.error) {
        procesandoInterno.value = false;
        const msg =
          Culqi.error.user_message ||
          Culqi.error.merchant_message ||
          'El pago no pudo procesarse. Puedes intentar con otro medio de pago.';
        errorMensaje.value = msg;
        emit('error', msg);
      }
    };

    // Escuchar eventos de cierre del modal de Culqi para desbloquear el botón
    window.addEventListener('message', (event) => {
      if (
        event.data === 'culqi_checkout_close' ||
        event.data?.type === 'culqi_close' ||
        event.data?.action === 'close'
      ) {
        procesandoInterno.value = false;
      }
    });
  }

  try {
    await cargarScriptCulqi();
  } catch (err) {
    console.warn('Culqi SDK no pudo cargarse en este entorno:', err);
  }
});

async function iniciarPago() {
  if (estaProcesando.value) return;
  errorMensaje.value = null;
  procesandoInterno.value = true;

  const Culqi = typeof window !== 'undefined' ? (window as any).Culqi : undefined;
  if (!Culqi) {
    errorMensaje.value = 'Pasarela de pago no inicializada. Por favor reintenta en unos segundos.';
    procesandoInterno.value = false;
    return;
  }

  try {
    Culqi.publicKey = culqiPublicKey.value;
    Culqi.settings({
      title: tenantStore?.nombre || 'Barbería Sodix',
      currency: props.moneda || 'PEN',
      amount: Math.max(100, Math.round(abonoNumero.value * 100)), // En centavos
    });
    Culqi.options({
      lang: 'es',
      installments: false,
      paymentMethods: {
        tarjeta: true,
        yape: true,
      },
    });
    Culqi.open();
  } catch (err: any) {
    procesandoInterno.value = false;
    errorMensaje.value = err?.message || 'Error al abrir el checkout de pago';
  }
}
</script>

<template>
  <div class="culqi-checkout space-y-4">
    <!-- Desglose de Pago -->
    <div class="bg-surface-marketing/90 border border-border-marketing/80 rounded-xl p-5 space-y-3">
      <div class="flex justify-between items-center text-sm">
        <span class="text-muted-marketing">Precio total del servicio:</span>
        <span class="font-bold text-ink-marketing">S/ {{ precioTotalNumero.toFixed(2) }}</span>
      </div>

      <div class="flex justify-between items-center text-sm pt-2 border-t border-border-marketing/40">
        <span class="text-muted-marketing font-semibold">Monto a abonar ahora (online):</span>
        <span class="font-bold text-accent text-lg">S/ {{ abonoNumero.toFixed(2) }}</span>
      </div>

      <div
        v-if="saldoNumero > 0"
        class="flex justify-between items-center text-xs text-muted-marketing pt-1"
      >
        <span>Saldo a pagar en el local:</span>
        <span class="font-semibold text-ink-marketing">S/ {{ saldoNumero.toFixed(2) }}</span>
      </div>
    </div>

    <!-- Mensaje de Error si el pago fue rechazado -->
    <div
      v-if="errorMensaje"
      class="bg-rose-950/40 border border-rose-800/60 rounded-xl p-4 text-rose-200 text-sm flex items-start gap-3"
    >
      <svg
        class="w-5 h-5 text-rose-400 shrink-0 mt-0.5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <div>
        <p class="font-semibold">Pago no completado</p>
        <p class="text-xs text-rose-300/90 mt-0.5">{{ errorMensaje }}</p>
      </div>
    </div>

    <!-- Botón Principal de Pago con Culqi -->
    <button
      id="btn-pagar-culqi"
      type="button"
      :disabled="estaProcesando"
      @click="iniciarPago"
      class="w-full py-3.5 px-6 rounded-xl font-bold text-base transition-all duration-200 flex items-center justify-center gap-3 shadow-lg"
      :class="[
        estaProcesando
          ? 'bg-accent/50 text-ink-marketing/60 cursor-not-allowed'
          : 'bg-accent text-ink-marketing hover:bg-accent/90 hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-accent/20',
      ]"
    >
      <template v-if="estaProcesando">
        <svg
          class="animate-spin -ml-1 mr-2 h-5 w-5 text-ink-marketing"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            class="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            stroke-width="4"
          ></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
        </svg>
        <span>Procesando...</span>
      </template>

      <template v-else>
        <svg
          class="w-5 h-5 text-ink-marketing"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
          />
        </svg>
        <span>Pagar S/ {{ abonoNumero.toFixed(2) }} con Culqi</span>
      </template>
    </button>

    <p class="text-center text-[11px] text-muted-marketing">
      🔒 Pago 100% seguro encriptado vía Culqi (Tarjetas Débito/Crédito y Yape).
    </p>
  </div>
</template>
