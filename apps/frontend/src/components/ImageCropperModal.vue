<template>
  <div
    v-if="modelValue"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    data-testid="image-cropper-modal"
  >
    <div
      class="bg-surface-marketing border border-border-marketing/90 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-200"
    >
      <!-- Botón Cerrar -->
      <button
        type="button"
        @click="cerrar"
        class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer"
        data-testid="btn-cerrar-cropper"
      >
        <X class="w-5 h-5" />
      </button>

      <!-- Encabezado -->
      <div class="space-y-1 pr-8">
        <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
          <Crop class="w-4 h-4 text-accent" />
          <span>Ajuste de Foto de Perfil</span>
        </div>
        <h2 class="font-display text-2xl text-ink-marketing font-bold tracking-wide">
          Encuadrar y Mover Imagen
        </h2>
        <p class="text-xs text-muted-marketing">
          Arrastra la imagen con el ratón o dedo para centrar el rostro dentro del círculo y ajusta el zoom.
        </p>
      </div>

      <!-- Selector de Imagen (Subir archivo o pegar URL) -->
      <div class="flex flex-wrap items-center gap-2 pt-1">
        <label
          class="inline-flex items-center gap-2 bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 font-semibold px-4 py-2 rounded-xl text-xs transition-colors cursor-pointer"
          data-testid="btn-subir-archivo"
        >
          <UploadCloud class="w-4 h-4" />
          <span>Elegir archivo local</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="hidden"
            @change="onArchivoSeleccionado"
            data-testid="input-file-cropper"
          />
        </label>

        <span class="text-xs text-muted-marketing font-medium">o</span>

        <!-- Input de URL rápida -->
        <div class="relative flex-1 min-w-[180px]">
          <input
            type="url"
            v-model="urlExterna"
            placeholder="Pegar URL de imagen..."
            class="w-full bg-bg-marketing border border-border-marketing rounded-xl pl-3 pr-8 py-2 text-xs text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent"
            @keydown.enter.prevent="cargarDesdeUrl"
            data-testid="input-url-cropper"
          />
          <button
            type="button"
            @click="cargarDesdeUrl"
            class="absolute right-2 top-2 text-muted-marketing hover:text-accent cursor-pointer"
            title="Cargar URL"
          >
            <ArrowRight class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Error si la imagen no carga -->
      <div
        v-if="errorCarga"
        class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2"
        data-testid="error-carga-imagen"
      >
        <AlertCircle class="w-4 h-4 shrink-0 text-rose-400" />
        <span>{{ errorCarga }}</span>
      </div>

      <!-- Visor de Recorte Interactivo (Área de Arrastre con Máscara Circular) -->
      <div
        v-if="imagenSrc"
        class="relative mx-auto w-64 h-64 sm:w-72 sm:h-72 rounded-2xl overflow-hidden bg-bg-marketing/90 border border-border-marketing select-none touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
        ref="visorRef"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
        @wheel.prevent="onWheel"
        data-testid="area-visor-cropper"
      >
        <!-- Imagen que se desplaza y escala -->
        <img
          ref="imgRef"
          :src="imagenSrc"
          alt="Foto para recortar"
          @load="onImagenCargada"
          @error="onImagenError"
          class="absolute max-w-none pointer-events-none transition-transform duration-75"
          :style="estiloTransformacion"
          draggable="false"
          data-testid="img-en-visor"
        />

        <!-- Máscara Oscura con Recorte Circular Transparente (SVG Mask) -->
        <svg
          class="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <defs>
            <mask id="circular-mask">
              <!-- Rectángulo blanco completo -->
              <rect x="0" y="0" width="100" height="100" fill="white" />
              <!-- Círculo negro que se hace transparente en la máscara -->
              <circle cx="50" cy="50" r="42" fill="black" />
            </mask>
          </defs>
          <!-- Capa oscura exterior -->
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill="rgba(0, 0, 0, 0.65)"
            mask="url(#circular-mask)"
          />
          <!-- Borde dorado circular del avatar -->
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="var(--color-accent, #c5a059)"
            stroke-width="1.5"
            stroke-dasharray="3 3"
          />
        </svg>

        <!-- Indicador de Arrastre Flotante -->
        <div
          v-if="!haInteractuado"
          class="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/70 border border-white/10 px-3 py-1 rounded-full text-[10px] text-white/80 pointer-events-none flex items-center gap-1.5 shadow"
        >
          <Move class="w-3 h-3 text-accent" />
          <span>Arrastra para mover</span>
        </div>
      </div>

      <!-- Placeholder si aún no hay imagen -->
      <div
        v-else
        class="w-64 h-64 sm:w-72 sm:h-72 mx-auto rounded-2xl border-2 border-dashed border-border-marketing flex flex-col items-center justify-center p-6 text-center text-muted-marketing space-y-3 bg-surface-marketing/40"
        data-testid="placeholder-sin-imagen"
      >
        <ImageIcon class="w-10 h-10 text-muted-marketing/60" />
        <p class="text-xs">Elige una foto de tu dispositivo o pega una URL para comenzar el ajuste.</p>
      </div>

      <!-- Controles de Zoom y Reset -->
      <div v-if="imagenSrc && imagenCargada" class="space-y-2 pt-1" data-testid="controles-zoom">
        <div class="flex items-center justify-between text-xs font-semibold text-ink-marketing">
          <span class="flex items-center gap-1.5">
            <ZoomIn class="w-3.5 h-3.5 text-accent" />
            <span>Nivel de Zoom</span>
          </span>
          <button
            type="button"
            @click="resetearAjustes"
            class="text-[11px] text-accent hover:underline flex items-center gap-1 cursor-pointer font-medium"
            data-testid="btn-reset-cropper"
          >
            <RotateCcw class="w-3 h-3" />
            <span>Restablecer</span>
          </button>
        </div>

        <div class="flex items-center gap-3">
          <button
            type="button"
            @click="ajustarZoom(-0.1)"
            class="p-1.5 rounded-lg bg-surface-marketing border border-border-marketing hover:border-accent text-muted-marketing hover:text-ink-marketing transition-colors cursor-pointer"
            title="Reducir zoom"
          >
            <Minus class="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min="1"
            max="3"
            step="0.02"
            v-model.number="zoom"
            class="w-full accent-accent cursor-pointer"
            data-testid="slider-zoom-cropper"
          />

          <button
            type="button"
            @click="ajustarZoom(0.1)"
            class="p-1.5 rounded-lg bg-surface-marketing border border-border-marketing hover:border-accent text-muted-marketing hover:text-ink-marketing transition-colors cursor-pointer"
            title="Aumentar zoom"
          >
            <Plus class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- Botones de Acción -->
      <div class="flex items-center justify-end gap-3 pt-3 border-t border-border-marketing/60">
        <button
          type="button"
          @click="cerrar"
          class="bg-surface-marketing hover:bg-surface-marketing/80 text-muted-marketing hover:text-ink-marketing border border-border-marketing px-4 py-2.5 rounded-xl font-semibold transition-colors cursor-pointer text-xs"
          data-testid="btn-cancelar-cropper"
        >
          Cancelar
        </button>

        <button
          type="button"
          @click="aplicarRecorte"
          :disabled="!imagenSrc || !imagenCargada || procesando"
          class="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-6 py-2.5 rounded-xl transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer text-xs"
          data-testid="btn-aplicar-cropper"
        >
          <Loader2 v-if="procesando" class="w-4 h-4 animate-spin" />
          <Check v-else class="w-4 h-4 stroke-[3]" />
          <span>{{ procesando ? 'Procesando...' : 'Aplicar Encuadre' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import {
  X,
  Crop,
  UploadCloud,
  ArrowRight,
  ZoomIn,
  RotateCcw,
  Minus,
  Plus,
  Move,
  Image as ImageIcon,
  AlertCircle,
  Check,
  Loader2,
} from 'lucide-vue-next';

const props = defineProps<{
  modelValue: boolean;
  imagenInicial?: string | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'aplicar', dataUrl: string): void;
}>();

// Estados
const imagenSrc = ref<string | null>(props.imagenInicial || null);
const imagenCargada = ref(false);
const errorCarga = ref<string | null>(null);
const urlExterna = ref('');
const procesando = ref(false);
const haInteractuado = ref(false);

// Parámetros de transformación (Pan & Zoom)
const zoom = ref(1);
const panX = ref(0);
const panY = ref(0);

// Referencias DOM
const visorRef = ref<HTMLElement | null>(null);
const imgRef = ref<HTMLImageElement | null>(null);

// Estado del arrastre
const isDragging = ref(false);
let startPointerX = 0;
let startPointerY = 0;
let startPanX = 0;
let startPanY = 0;

// Dimensiones intrínsecas de la imagen
const imgNaturalWidth = ref(0);
const imgNaturalHeight = ref(0);

// Tamaño base con que se despliega la imagen (contain/cover)
const imgBaseWidth = ref(0);
const imgBaseHeight = ref(0);

// Reiniciar valores al abrir el modal con una nueva imagen
watch(
  () => props.modelValue,
  (abierto) => {
    if (abierto) {
      errorCarga.value = null;
      urlExterna.value = '';
      procesando.value = false;
      haInteractuado.value = false;
      if (props.imagenInicial) {
        imagenSrc.value = props.imagenInicial;
      }
      resetearAjustes();
    }
  },
);

const estiloTransformacion = computed(() => {
  if (!imagenCargada.value) return {};
  const w = imgBaseWidth.value * zoom.value;
  const h = imgBaseHeight.value * zoom.value;

  return {
    width: `${w}px`,
    height: `${h}px`,
    transform: `translate(${panX.value}px, ${panY.value}px)`,
  };
});

function resetearAjustes() {
  zoom.value = 1;
  panX.value = 0;
  panY.value = 0;
}

function ajustarZoom(delta: number) {
  const nuevo = Math.min(3, Math.max(1, Number((zoom.value + delta).toFixed(2))));
  zoom.value = nuevo;
}

function onWheel(e: WheelEvent) {
  haInteractuado.value = true;
  const delta = e.deltaY < 0 ? 0.05 : -0.05;
  ajustarZoom(delta);
}

function onArchivoSeleccionado(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    errorCarga.value = 'Por favor selecciona un archivo de imagen válido (JPEG, PNG, WebP).';
    return;
  }

  const reader = new FileReader();
  reader.onload = (event) => {
    errorCarga.value = null;
    imagenSrc.value = event.target?.result as string;
    resetearAjustes();
  };
  reader.onerror = () => {
    errorCarga.value = 'No se pudo leer el archivo seleccionado.';
  };
  reader.readAsDataURL(file);
}

function cargarDesdeUrl() {
  if (!urlExterna.value.trim()) return;
  errorCarga.value = null;
  imagenSrc.value = urlExterna.value.trim();
  resetearAjustes();
}

function onImagenCargada(e: Event) {
  const img = e.target as HTMLImageElement;
  imgNaturalWidth.value = img.naturalWidth;
  imgNaturalHeight.value = img.naturalHeight;
  imagenCargada.value = true;
  errorCarga.value = null;

  // Calcular tamaño base para cubrir el visor (área de 250px aproximadamente)
  const visorW = visorRef.value?.clientWidth || 280;
  const visorH = visorRef.value?.clientHeight || 280;

  const aspect = img.naturalWidth / img.naturalHeight;
  if (aspect >= 1) {
    // Imagen horizontal o cuadrada: la altura llena el visor
    imgBaseHeight.value = visorH;
    imgBaseWidth.value = visorH * aspect;
  } else {
    // Imagen vertical: el ancho llena el visor
    imgBaseWidth.value = visorW;
    imgBaseHeight.value = visorW / aspect;
  }
}

function onImagenError() {
  imagenCargada.value = false;
  errorCarga.value = 'No se pudo cargar la imagen. Si es una URL externa, verifica que sea pública.';
}

// Control de Arrastre (Pointer Events)
function onPointerDown(e: PointerEvent) {
  if (!imagenCargada.value) return;
  haInteractuado.value = true;
  isDragging.value = true;
  startPointerX = e.clientX;
  startPointerY = e.clientY;
  startPanX = panX.value;
  startPanY = panY.value;

  (e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  if (!isDragging.value) return;
  const dx = e.clientX - startPointerX;
  const dy = e.clientY - startPointerY;
  panX.value = startPanX + dx;
  panY.value = startPanY + dy;
}

function onPointerUp(e: PointerEvent) {
  if (!isDragging.value) return;
  isDragging.value = false;
  try {
    (e.currentTarget as HTMLElement)?.releasePointerCapture?.(e.pointerId);
  } catch {
    // Silencioso
  }
}

// Generación del Canvas y Recorte Físico
async function aplicarRecorte() {
  if (!imagenSrc.value || !imagenCargada.value || !imgRef.value || !visorRef.value) return;

  try {
    procesando.value = true;

    // Crear canvas offscreen de 400x400 para excelente nitidez en avatares
    const canvas = document.createElement('canvas');
    const size = 400;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('No se pudo inicializar el contexto de imagen 2D.');
    }

    // Dimensiones en pantalla
    const visorRect = visorRef.value.getBoundingClientRect();
    const circleDiameter = visorRect.width * 0.84; // radio 42% = diámetro 84%
    const circleRadius = circleDiameter / 2;
    const circleCenterX = visorRect.width / 2;
    const circleCenterY = visorRect.height / 2;

    // Dimensiones de la imagen en pantalla con zoom
    const displayedImgW = imgBaseWidth.value * zoom.value;
    const displayedImgH = imgBaseHeight.value * zoom.value;

    // Esquina superior izquierda de la imagen renderizada en el visor:
    // La imagen está centrada (left = (visorW - displayedImgW)/2 + panX)
    const imgScreenLeft = (visorRect.width - displayedImgW) / 2 + panX.value;
    const imgScreenTop = (visorRect.height - displayedImgH) / 2 + panY.value;

    // Relación entre la imagen renderizada y la original intrínseca
    const scaleToNaturalX = imgNaturalWidth.value / displayedImgW;
    const scaleToNaturalY = imgNaturalHeight.value / displayedImgH;

    // El círculo de encuadre en coordenadas de la imagen original:
    const circleLeftOnScreen = circleCenterX - circleRadius;
    const circleTopOnScreen = circleCenterY - circleRadius;

    const sourceCropX = (circleLeftOnScreen - imgScreenLeft) * scaleToNaturalX;
    const sourceCropY = (circleTopOnScreen - imgScreenTop) * scaleToNaturalY;
    const sourceCropW = circleDiameter * scaleToNaturalX;
    const sourceCropH = circleDiameter * scaleToNaturalY;

    // Cargar imagen en un elemento Image limpio para evitar problemas de CORS en canvas
    const imgElement = new Image();
    imgElement.crossOrigin = 'anonymous';

    await new Promise<void>((resolve, reject) => {
      imgElement.onload = () => resolve();
      imgElement.onerror = () => reject(new Error('Error al preparar la imagen para el recorte.'));
      imgElement.src = imagenSrc.value!;
    });

    // Dibujar en el canvas
    ctx.drawImage(
      imgElement,
      sourceCropX,
      sourceCropY,
      sourceCropW,
      sourceCropH,
      0,
      0,
      size,
      size,
    );

    // Exportar como WebP optimizado (fallback a JPEG)
    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/webp', 0.9);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      }
    } catch {
      dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    }

    emit('aplicar', dataUrl);
    cerrar();
  } catch (err: any) {
    errorCarga.value = err?.message || 'Ocurrió un error al procesar el recorte de la imagen.';
  } finally {
    procesando.value = false;
  }
}

function cerrar() {
  emit('update:modelValue', false);
}
</script>
