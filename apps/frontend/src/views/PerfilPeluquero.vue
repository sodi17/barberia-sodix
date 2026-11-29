<template>
  <div class="min-h-screen bg-bg-marketing text-ink-marketing font-sans flex flex-col selection:bg-accent selection:text-bg-marketing">
    <!-- Header de la Aplicación -->
    <AppHeader />

    <main class="flex-1 py-8 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full">
      <!-- Mensaje Flash / Toast -->
      <transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0 -translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 -translate-y-2"
      >
        <div
          v-if="toastMensaje"
          class="fixed top-20 right-4 sm:right-8 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium backdrop-blur-md"
          :class="toastTipo === 'exito' ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200' : 'bg-rose-950/90 border-rose-500/40 text-rose-200'"
          data-testid="toast-notificacion"
        >
          <CheckCircle2 v-if="toastTipo === 'exito'" class="w-5 h-5 text-emerald-400 shrink-0" />
          <AlertCircle v-else class="w-5 h-5 text-rose-400 shrink-0" />
          <span>{{ toastMensaje }}</span>
          <button
            type="button"
            @click="toastMensaje = null"
            class="p-1 text-muted-marketing hover:text-ink-marketing ml-2 cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </transition>

      <!-- Encabezado de la Vista -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider mb-1">
            <UserCheck class="w-4 h-4 text-accent" />
            <span>Panel del Barbero</span>
          </div>
          <h1 class="font-display text-3xl sm:text-4xl text-ink-marketing tracking-wider uppercase font-bold" data-testid="titulo-perfil-peluquero">
            Mi Perfil Profesional
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Gestiona tu especialidad, biografía y foto pública visible para los clientes al reservar.
          </p>
        </div>

        <!-- Enlace de regreso a Mi Agenda -->
        <RouterLink
          to="/panel/agenda"
          class="inline-flex items-center gap-2 bg-surface-marketing/90 hover:bg-surface-marketing border border-border-marketing hover:border-accent/40 text-muted-marketing hover:text-ink-marketing px-4 py-2 rounded-2xl text-xs font-semibold transition-all self-start sm:self-auto cursor-pointer shadow-sm"
          data-testid="link-volver-agenda"
        >
          <Calendar class="w-4 h-4 text-accent" />
          <span>Ir a Mi Agenda</span>
        </RouterLink>
      </div>

      <!-- Estado de Carga (Skeleton) -->
      <div v-if="cargando" class="space-y-6" data-testid="esqueleto-carga-perfil">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div class="lg:col-span-2 h-96 bg-surface-marketing/50 border border-border-marketing rounded-3xl animate-pulse"></div>
          <div class="h-96 bg-surface-marketing/50 border border-border-marketing rounded-3xl animate-pulse"></div>
        </div>
      </div>

      <!-- Estado de Error -->
      <div
        v-else-if="error"
        class="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-8 text-center max-w-lg mx-auto space-y-4 my-8"
        data-testid="estado-error-perfil"
      >
        <div class="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center">
          <AlertCircle class="w-6 h-6" />
        </div>
        <div>
          <h3 class="font-bold text-lg text-ink-marketing">No pudimos cargar tu perfil</h3>
          <p class="text-xs sm:text-sm text-muted-marketing mt-1">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarPerfil"
          class="bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>

      <!-- Contenido Principal: Formulario + Vista Previa -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start" data-testid="contenido-perfil-peluquero">
        <!-- Columna Izquierda: Formulario de Edición -->
        <div class="lg:col-span-2 bg-surface-marketing border border-border-marketing/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div class="border-b border-border-marketing/60 pb-4">
            <h2 class="text-lg font-bold text-ink-marketing flex items-center gap-2">
              <Sparkles class="w-5 h-5 text-accent" />
              <span>Información Pública del Estilista</span>
            </h2>
            <p class="text-xs text-muted-marketing mt-1">
              Esta información se muestra en el catálogo del equipo y durante el proceso de reserva.
            </p>
          </div>

          <form @submit.prevent="guardarCambios" class="space-y-5 text-xs" data-testid="form-perfil-peluquero">
            <!-- Datos de cuenta base (Informativos / Solo lectura) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-bg-marketing/40 border border-border-marketing/40 rounded-2xl">
              <div class="space-y-1">
                <span class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider block">Nombre</span>
                <p class="font-bold text-sm text-ink-marketing" data-testid="perfil-nombre-estatico">
                  {{ perfilData.nombre }}
                </p>
              </div>

              <div class="space-y-1">
                <span class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider block">Correo Electrónico</span>
                <p class="font-mono text-xs text-muted-marketing truncate" :title="perfilData.email" data-testid="perfil-email-estatico">
                  {{ perfilData.email }}
                </p>
              </div>
            </div>

            <!-- Especialidad -->
            <div class="space-y-1.5">
              <div class="flex justify-between items-center">
                <label class="font-semibold text-ink-marketing block">Especialidad o Título Profesional</label>
                <span class="text-[11px] font-mono text-muted-marketing">
                  {{ (form.especialidad || '').length }}/150
                </span>
              </div>
              <input
                type="text"
                v-model="form.especialidad"
                maxlength="150"
                placeholder="Ej: Master Barber / Especialista en Fade & Barba Clásica"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-4 py-3 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-sm transition-colors"
                data-testid="input-especialidad"
              />
              <p class="text-[11px] text-muted-marketing">
                Tu título principal o especialidad destacada (ej: Fade Master, Colorista, Barbero Clásico).
              </p>
            </div>

            <!-- Biografía Corta -->
            <div class="space-y-1.5">
              <div class="flex justify-between items-center">
                <label class="font-semibold text-ink-marketing block">Biografía Corta</label>
                <span class="text-[11px] font-mono text-muted-marketing">
                  {{ (form.bio || '').length }}/1000
                </span>
              </div>
              <textarea
                v-model="form.bio"
                maxlength="1000"
                rows="4"
                placeholder="Cuéntale a tus clientes sobre tu trayectoria, técnicas favoritas y estilo de trabajo..."
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-4 py-3 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-xs leading-relaxed transition-colors resize-none"
                data-testid="input-bio"
              ></textarea>
              <p class="text-[11px] text-muted-marketing">
                Máximo 1000 caracteres. Será visible en tu tarjeta del equipo.
              </p>
            </div>

              <!-- URL de Foto de Perfil -->
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <label class="font-semibold text-ink-marketing block">Foto de Perfil</label>
                  <button
                    type="button"
                    @click="modalCropperAbierto = true"
                    class="inline-flex items-center gap-1.5 text-xs text-accent hover:text-accent-hover font-semibold cursor-pointer transition-colors"
                    data-testid="btn-abrir-cropper"
                  >
                    <Crop class="w-3.5 h-3.5" />
                    <span>Mover / Encuadrar Imagen</span>
                  </button>
                </div>
                <div class="relative">
                  <input
                    type="text"
                    v-model="form.fotoUrl"
                    placeholder="https://ejemplo.com/mi-foto.jpg o sube una imagen"
                    class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-4 py-3 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-xs font-mono transition-colors"
                    data-testid="input-foto-url"
                  />
                </div>
                <div class="flex items-center gap-3">
                  <button
                    type="button"
                    @click="modalCropperAbierto = true"
                    class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 border border-accent/40 text-accent font-semibold px-3.5 py-2 rounded-xl text-xs transition-all shadow-sm cursor-pointer"
                    data-testid="btn-subir-encuadrar-foto"
                  >
                    <Camera class="w-4 h-4" />
                    <span>Subir o Mover Foto</span>
                  </button>
                  <p class="text-[11px] text-muted-marketing">
                    Arrastra para mover el rostro dentro del círculo y ajusta el zoom interactivo.
                  </p>
                </div>
              </div>

              <!-- Error de Formulario -->
              <div v-if="errorForm" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2" data-testid="error-formulario">
                <AlertCircle class="w-4 h-4 shrink-0 text-rose-400" />
                <span>{{ errorForm }}</span>
              </div>

              <!-- Botones de Acción -->
              <div class="flex items-center justify-end gap-3 pt-4 border-t border-border-marketing/60">
                <button
                  type="button"
                  @click="restablecerForm"
                  :disabled="guardando"
                  class="bg-surface-marketing hover:bg-surface-marketing/80 text-muted-marketing hover:text-ink-marketing border border-border-marketing px-4 py-2.5 rounded-xl font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  data-testid="btn-cancelar-perfil"
                >
                  Restablecer
                </button>

                <button
                  type="submit"
                  :disabled="guardando"
                  class="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-6 py-2.5 rounded-xl transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer text-xs"
                  data-testid="btn-guardar-perfil"
                >
                  <Loader2 v-if="guardando" class="w-4 h-4 animate-spin" />
                  <Save v-else class="w-4 h-4" />
                  <span>{{ guardando ? 'Guardando...' : 'Guardar Perfil' }}</span>
                </button>
              </div>
            </form>
          </div>

          <!-- Columna Derecha: Vista Previa Pública en Tiempo Real -->
          <div class="space-y-4">
            <div class="bg-surface-marketing border border-border-marketing/80 rounded-3xl p-6 shadow-sm space-y-5 sticky top-28" data-testid="preview-perfil-tarjeta">
              <div class="flex items-center justify-between border-b border-border-marketing/60 pb-3">
                <span class="text-xs font-bold text-accent uppercase tracking-wider flex items-center gap-1.5">
                  <Eye class="w-3.5 h-3.5" />
                  <span>Vista Previa del Cliente</span>
                </span>
                <span class="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span>Activo</span>
                </span>
              </div>

              <!-- Avatar Preview Interactivo con botón para mover/encuadrar -->
              <div class="flex flex-col items-center text-center space-y-3 pt-2">
                <div
                  class="relative group cursor-pointer"
                  @click="modalCropperAbierto = true"
                  title="Haz clic para mover y encuadrar la foto"
                  data-testid="preview-avatar-container"
                >
                  <img
                    v-if="form.fotoUrl && !fotoError"
                    :src="form.fotoUrl"
                    :alt="perfilData.nombre"
                    @error="fotoError = true"
                    class="w-28 h-28 rounded-full object-cover border-2 border-accent shadow-md shadow-accent/10 transition-transform group-hover:scale-105"
                    data-testid="preview-foto-img"
                  />
                  <div
                    v-else
                    class="w-28 h-28 rounded-full bg-bg-marketing border-2 border-accent/60 flex items-center justify-center text-2xl font-bold font-display text-accent shadow-inner transition-transform group-hover:scale-105"
                    data-testid="preview-avatar-fallback"
                  >
                    {{ iniciales }}
                  </div>
                  <!-- Overlay Hover con ícono de cámara y texto -->
                  <div
                    class="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-semibold gap-1 pointer-events-none"
                    data-testid="avatar-hover-overlay"
                  >
                    <Camera class="w-5 h-5 text-accent" />
                    <span>Mover Foto</span>
                  </div>
                </div>

                <div>
                  <h3 class="font-display text-xl text-ink-marketing font-bold tracking-wide" data-testid="preview-nombre">
                    {{ perfilData.nombre }}
                  </h3>
                  <p class="text-xs font-semibold text-accent mt-0.5" data-testid="preview-especialidad">
                    {{ form.especialidad || 'Estilista Profesional' }}
                  </p>
                </div>
              </div>

              <!-- Bio Preview -->
              <div class="bg-bg-marketing/60 border border-border-marketing/60 rounded-2xl p-4 text-xs">
                <span class="text-[10px] font-semibold uppercase tracking-wider text-muted-marketing block mb-1">
                  Biografía
                </span>
                <p class="text-ink-marketing/90 leading-relaxed italic text-[11px]" data-testid="preview-bio">
                  "{{ form.bio || 'Sin biografía especificada. Añade una breve descripción sobre tu experiencia y pasión por la barbería.' }}"
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- Modal para Mover / Encuadrar Imagen -->
      <ImageCropperModal
        v-model="modalCropperAbierto"
        :imagen-inicial="form.fotoUrl"
        @aplicar="onFotoAjustada"
      />
    </div>
  </template>

  <script setup lang="ts">
  import { ref, computed, watch, onMounted } from 'vue';
  import { useRouter } from 'vue-router';
  import {
    UserCheck,
    Calendar,
    Sparkles,
    Save,
    Loader2,
    AlertCircle,
    CheckCircle2,
    X,
    Eye,
    Camera,
    Crop,
  } from 'lucide-vue-next';
  import AppHeader from '../components/AppHeader.vue';
  import ImageCropperModal from '../components/ImageCropperModal.vue';

export interface PerfilData {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  especialidad: string | null;
  bio: string | null;
  fotoUrl: string | null;
}

const rawRouter = useRouter();

const cargando = ref(true);
const guardando = ref(false);
const error = ref(false);
const errorMensaje = ref('No pudimos cargar tus datos.');
const errorForm = ref<string | null>(null);

const toastMensaje = ref<string | null>(null);
const toastTipo = ref<'exito' | 'error'>('exito');
let toastTimeout: any = null;

const mostrarToast = (mensaje: string, tipo: 'exito' | 'error' = 'exito') => {
  toastMensaje.value = mensaje;
  toastTipo.value = tipo;
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastMensaje.value = null;
  }, 4000);
};

const perfilData = ref<PerfilData>({
  id: '',
  nombre: '',
  email: '',
  telefono: null,
  especialidad: null,
  bio: null,
  fotoUrl: null,
});

const form = ref({
  especialidad: '',
  bio: '',
  fotoUrl: '',
});

const fotoError = ref(false);
const modalCropperAbierto = ref(false);

const onFotoAjustada = (dataUrl: string) => {
  form.value.fotoUrl = dataUrl;
  fotoError.value = false;
  mostrarToast('Foto ajustada correctamente. Guarda los cambios para aplicar.', 'exito');
};

// Resetear flag de foto error cuando cambia la URL
watch(
  () => form.value.fotoUrl,
  () => {
    fotoError.value = false;
  },
);

const iniciales = computed(() => {
  const n = perfilData.value.nombre.trim();
  if (!n) return 'B';
  const parts = n.split(/\s+/);
  if (parts.length === 1) return parts[0]?.slice(0, 2).toUpperCase() ?? 'B';
  return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
});

const cargarPerfil = async () => {
  try {
    cargando.value = true;
    error.value = false;

    const res = await fetch('/api/panel/perfil');

    if (res.status === 401) {
      if (rawRouter?.push) {
        rawRouter.push('/login?redirect=/panel/perfil');
      }
      return;
    }

    if (res.status === 403) {
      errorMensaje.value = 'No tienes permiso para acceder al perfil de peluquero.';
      throw new Error(errorMensaje.value);
    }

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error?.message || 'Error al obtener el perfil.');
    }

    const data: PerfilData = await res.json();
    perfilData.value = { ...data };
    form.value = {
      especialidad: data.especialidad ?? '',
      bio: data.bio ?? '',
      fotoUrl: data.fotoUrl ?? '',
    };
  } catch (err: any) {
    error.value = true;
    errorMensaje.value = err?.message || 'Error al conectar con el servidor.';
  } finally {
    cargando.value = false;
  }
};

const restablecerForm = () => {
  form.value = {
    especialidad: perfilData.value.especialidad ?? '',
    bio: perfilData.value.bio ?? '',
    fotoUrl: perfilData.value.fotoUrl ?? '',
  };
  errorForm.value = null;
  fotoError.value = false;
};

const guardarCambios = async () => {
  try {
    errorForm.value = null;

    if (form.value.especialidad && form.value.especialidad.length > 150) {
      errorForm.value = 'La especialidad no puede superar los 150 caracteres.';
      return;
    }

    if (form.value.bio && form.value.bio.length > 1000) {
      errorForm.value = 'La biografía no puede superar los 1000 caracteres.';
      return;
    }

    if (form.value.fotoUrl && form.value.fotoUrl.trim()) {
      const val = form.value.fotoUrl.trim();
      const isDataUrl = val.startsWith('data:image/');
      if (!isDataUrl) {
        try {
          new URL(val);
        } catch {
          errorForm.value = 'La URL de la foto no tiene un formato web válido (debe empezar con http:// o https://).';
          return;
        }
      }
    }

    guardando.value = true;

    const payload = {
      especialidad: form.value.especialidad.trim() || null,
      bio: form.value.bio.trim() || null,
      fotoUrl: form.value.fotoUrl.trim() || null,
    };

    const res = await fetch('/api/panel/perfil', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al guardar los cambios del perfil.');
    }

    perfilData.value.especialidad = payload.especialidad;
    perfilData.value.bio = payload.bio;
    perfilData.value.fotoUrl = payload.fotoUrl;

    mostrarToast(data?.mensaje || 'Perfil profesional actualizado exitosamente.', 'exito');
  } catch (err: any) {
    const msg = err?.message || 'Ocurrió un error al actualizar el perfil.';
    errorForm.value = msg;
    mostrarToast(msg, 'error');
  } finally {
    guardando.value = false;
  }
};

onMounted(() => {
  cargarPerfil();
});
</script>
