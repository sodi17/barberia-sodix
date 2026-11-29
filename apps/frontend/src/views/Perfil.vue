<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useForm, useField } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { updateProfileSchema, type UpdateProfileInput } from '@barberia-sodix/shared';
import { useAuthStore } from '../stores/auth';
import { apiFetch, ApiError } from '../lib/api';
import { AlertCircle, CheckCircle2, Loader2, User, KeyRound, Save } from 'lucide-vue-next';

const authStore = useAuthStore();

const errorMessage = ref<string | null>(null);
const successMessage = ref<string | null>(null);
const loadingProfile = ref<boolean>(true);

const { handleSubmit, isSubmitting, resetForm, setValues } = useForm<UpdateProfileInput>({
  validationSchema: toTypedSchema(updateProfileSchema),
  initialValues: {
    nombre: '',
    email: '',
    telefono: '',
    currentPassword: '',
    newPassword: '',
  },
});

const { value: nombre, errorMessage: nombreError } = useField<string>('nombre');
const { value: email, errorMessage: emailError } = useField<string>('email');
const { value: telefono, errorMessage: telefonoError } = useField<string>('telefono');
const { value: currentPassword, errorMessage: currentPasswordError } = useField<string>('currentPassword');
const { value: newPassword, errorMessage: newPasswordError } = useField<string>('newPassword');

onMounted(async () => {
  try {
    const data = await apiFetch<any>('/perfil');
    authStore.setUser(data);
    setValues({
      nombre: data.nombre || '',
      email: data.email || '',
      telefono: data.telefono || '',
      currentPassword: '',
      newPassword: '',
    });
  } catch {
    // Si falla cargar perfil, usar datos de authStore.user si existen
    if (authStore.user) {
      setValues({
        nombre: authStore.user.nombre || '',
        email: authStore.user.email || '',
        telefono: authStore.user.telefono || '',
        currentPassword: '',
        newPassword: '',
      });
    }
  } finally {
    loadingProfile.value = false;
  }
});

const onSubmit = handleSubmit(async (values) => {
  errorMessage.value = null;
  successMessage.value = null;

  // Filtrar valores vacíos no modificados
  const payload: UpdateProfileInput = {};
  if (values.nombre) payload.nombre = values.nombre;
  if (values.email) payload.email = values.email;
  if (values.telefono !== undefined) payload.telefono = values.telefono;
  if (values.newPassword) {
    payload.currentPassword = values.currentPassword;
    payload.newPassword = values.newPassword;
  }

  try {
    const updatedUser = await apiFetch<any>('/perfil', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    // Sincronizar datos actualizados en Pinia authStore
    authStore.setUser(updatedUser);

    successMessage.value = 'Perfil actualizado correctamente.';
    setValues({
      nombre: updatedUser.nombre,
      email: updatedUser.email,
      telefono: updatedUser.telefono || '',
      currentPassword: '',
      newPassword: '',
    });
  } catch (err: any) {
    if (err instanceof ApiError) {
      if (err.code === 'EMAIL_ALREADY_EXISTS') {
        errorMessage.value = 'El correo electrónico ya está registrado por otro usuario.';
      } else if (err.code === 'PHONE_ALREADY_EXISTS') {
        errorMessage.value = 'El número de teléfono ya está registrado por otro usuario.';
      } else if (err.code === 'INVALID_CURRENT_PASSWORD') {
        errorMessage.value = 'La contraseña actual es incorrecta.';
      } else {
        errorMessage.value = err.message;
      }
    } else {
      errorMessage.value = 'Ocurrió un error inesperado al actualizar el perfil.';
    }
  }
});

defineExpose({
  onSubmit,
});
</script>

<template>
  <div class="min-h-screen bg-[#F5F1E8] py-10 pb-24 md:pb-10 px-4 sm:px-6 lg:px-8 text-[#1B1918]">
    <div class="max-w-3xl mx-auto">
      <!-- Encabezado de la Vista -->
      <div class="mb-8">
        <h1 class="text-3xl font-bold tracking-tight text-[#1B1918]">Mi Perfil</h1>
        <p class="mt-1 text-sm text-stone-600">
          Administra tu información personal y seguridad de tu cuenta
        </p>
      </div>

      <!-- Estado de Carga Inicial -->
      <div v-if="loadingProfile" class="bg-white p-12 rounded-xl border border-[#E3DCCB] text-center shadow-sm">
        <Loader2 class="w-8 h-8 animate-spin text-[#7A1F2B] mx-auto" />
        <p class="mt-3 text-sm text-stone-600 font-medium">Cargando información del perfil...</p>
      </div>

      <div v-else class="space-y-6">
        <!-- Banner de Error Global -->
        <div
          v-if="errorMessage"
          class="p-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3 shadow-sm"
          role="alert"
        >
          <AlertCircle class="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p class="font-medium">Error al actualizar perfil</p>
            <p class="mt-0.5 text-xs text-red-700">{{ errorMessage }}</p>
          </div>
        </div>

        <!-- Banner de Éxito -->
        <div
          v-if="successMessage"
          class="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-3 shadow-sm"
        >
          <CheckCircle2 class="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p class="font-medium">{{ successMessage }}</p>
          </div>
        </div>

        <form @submit.prevent="onSubmit" class="space-y-6" novalidate>
          <!-- Tarjeta 1: Datos Personales -->
          <div class="bg-white p-6 sm:p-8 rounded-xl border border-[#E3DCCB] shadow-sm">
            <div class="flex items-center gap-3 border-b border-[#E3DCCB] pb-4 mb-6">
              <div class="w-10 h-10 rounded-full bg-[#7A1F2B]/10 flex items-center justify-center text-[#7A1F2B]">
                <User class="w-5 h-5" />
              </div>
              <div>
                <h2 class="text-lg font-bold text-[#1B1918]">Información Personal</h2>
                <p class="text-xs text-stone-500">Actualiza tu nombre, correo o número de contacto</p>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <!-- Campo Nombre -->
              <div class="sm:col-span-2">
                <label for="nombre" class="block text-sm font-medium text-[#1B1918]">
                  Nombre completo
                </label>
                <div class="mt-1">
                  <input
                    id="nombre"
                    v-model="nombre"
                    type="text"
                    required
                    placeholder="Juan Pérez"
                    class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                    :class="{ 'border-red-500 focus:ring-red-500/20': nombreError }"
                  />
                </div>
                <p v-if="nombreError" class="mt-1 text-xs text-red-600">{{ nombreError }}</p>
              </div>

              <!-- Campo Email -->
              <div>
                <label for="email" class="block text-sm font-medium text-[#1B1918]">
                  Correo electrónico
                </label>
                <div class="mt-1">
                  <input
                    id="email"
                    v-model="email"
                    type="email"
                    required
                    placeholder="ejemplo@correo.com"
                    class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                    :class="{ 'border-red-500 focus:ring-red-500/20': emailError }"
                  />
                </div>
                <p v-if="emailError" class="mt-1 text-xs text-red-600">{{ emailError }}</p>
              </div>

              <!-- Campo Teléfono -->
              <div>
                <label for="telefono" class="block text-sm font-medium text-[#1B1918]">
                  Teléfono / Celular <span class="text-xs text-stone-500 font-normal">(Opcional)</span>
                </label>
                <div class="mt-1">
                  <input
                    id="telefono"
                    v-model="telefono"
                    type="tel"
                    placeholder="+51987654321"
                    class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                    :class="{ 'border-red-500 focus:ring-red-500/20': telefonoError }"
                  />
                </div>
                <p v-if="telefonoError" class="mt-1 text-xs text-red-600">{{ telefonoError }}</p>
              </div>
            </div>
          </div>

          <!-- Tarjeta 2: Seguridad y Contraseña -->
          <div class="bg-white p-6 sm:p-8 rounded-xl border border-[#E3DCCB] shadow-sm">
            <div class="flex items-center gap-3 border-b border-[#E3DCCB] pb-4 mb-6">
              <div class="w-10 h-10 rounded-full bg-[#7A1F2B]/10 flex items-center justify-center text-[#7A1F2B]">
                <KeyRound class="w-5 h-5" />
              </div>
              <div>
                <h2 class="text-lg font-bold text-[#1B1918]">Cambio de Contraseña</h2>
                <p class="text-xs text-stone-500">Completa solo si deseas actualizar tu contraseña de acceso</p>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <!-- Campo Contraseña Actual -->
              <div>
                <label for="currentPassword" class="block text-sm font-medium text-[#1B1918]">
                  Contraseña actual
                </label>
                <div class="mt-1">
                  <input
                    id="currentPassword"
                    v-model="currentPassword"
                    type="password"
                    autocomplete="current-password"
                    placeholder="••••••••"
                    class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                    :class="{ 'border-red-500 focus:ring-red-500/20': currentPasswordError }"
                  />
                </div>
                <p v-if="currentPasswordError" class="mt-1 text-xs text-red-600">{{ currentPasswordError }}</p>
              </div>

              <!-- Campo Nueva Contraseña -->
              <div>
                <label for="newPassword" class="block text-sm font-medium text-[#1B1918]">
                  Nueva contraseña
                </label>
                <div class="mt-1">
                  <input
                    id="newPassword"
                    v-model="newPassword"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Mínimo 8 caracteres"
                    class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                    :class="{ 'border-red-500 focus:ring-red-500/20': newPasswordError }"
                  />
                </div>
                <p v-if="newPasswordError" class="mt-1 text-xs text-red-600">{{ newPasswordError }}</p>
              </div>
            </div>
          </div>

          <!-- Botón de Envío -->
          <div class="flex justify-end pt-2">
            <button
              type="submit"
              :disabled="isSubmitting || authStore.loading"
              class="w-full sm:w-auto min-w-[200px] flex justify-center items-center gap-2 rounded-lg bg-[#7A1F2B] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#5E1620] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B] disabled:opacity-60 disabled:cursor-not-allowed transition-colors min-h-[44px]"
            >
              <Loader2 v-if="isSubmitting || authStore.loading" class="w-4 h-4 animate-spin" />
              <Save v-else class="w-4 h-4" />
              <span>{{ isSubmitting || authStore.loading ? 'Guardando cambios...' : 'Guardar Cambios' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
