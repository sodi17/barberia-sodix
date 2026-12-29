<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useForm, useField } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { registerSchema, type RegisterInput } from '@barberia-sodix/shared';
import { useAuthStore } from '../stores/auth';
import { useTenantStore } from '../stores/tenant';
import { AlertCircle, CheckCircle2, Loader2, Scissors } from 'lucide-vue-next';
import BotonGoogle from '../components/BotonGoogle.vue';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
let tenantStore: any = null;
try {
  tenantStore = useTenantStore();
} catch {
  tenantStore = null;
}
const nombreBarberia = computed(() => tenantStore?.nombre || 'Barbería Sodix');

const errorMessage = ref<string | null>(null);
const successMessage = ref<string | null>(null);

const { handleSubmit, isSubmitting } = useForm<RegisterInput>({
  validationSchema: toTypedSchema(registerSchema),
  initialValues: {
    nombre: '',
    email: '',
    telefono: '',
    password: '',
  },
});

const { value: nombre, errorMessage: nombreError } = useField<string>('nombre');
const { value: email, errorMessage: emailError } = useField<string>('email');
const { value: telefono, errorMessage: telefonoError } = useField<string>('telefono');
const { value: password, errorMessage: passwordError } = useField<string>('password');

const onSubmit = handleSubmit(async (values) => {
  errorMessage.value = null;
  successMessage.value = null;
  authStore.clearError();

  try {
    // 1. Crear cuenta
    await authStore.registro(values);
    successMessage.value = '¡Cuenta creada con éxito! Iniciando sesión...';

    // 2. Iniciar sesión automáticamente
    await authStore.login({
      email: values.email,
      password: values.password,
    });

    // Redirección posterior al registro y login exitoso
    const redirectPath = (route.query.redirect as string) || null;
    if (redirectPath) {
      router.push(redirectPath);
      return;
    }

    router.push(tenantStore?.tenantPath ? tenantStore.tenantPath('/') : '/');
  } catch (err: any) {
    if (err?.code === 'EMAIL_ALREADY_EXISTS') {
      errorMessage.value = 'El correo electrónico ingresado ya está registrado.';
    } else if (err?.code === 'PHONE_ALREADY_EXISTS') {
      errorMessage.value = 'El número de teléfono ingresado ya está registrado.';
    } else {
      errorMessage.value =
        err?.message || 'Ocurrió un error al crear la cuenta. Por favor, intente nuevamente.';
    }
  }
});

defineExpose({
  onSubmit,
});
</script>

<template>
  <div class="min-h-screen bg-[#F5F1E8] flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-[#1B1918]">
    <div class="sm:mx-auto sm:w-full sm:max-w-md text-center">
      <div class="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#7A1F2B] text-white mb-3 shadow">
        <Scissors class="w-7 h-7" />
      </div>
      <h2 class="text-3xl font-bold tracking-tight text-[#1B1918]">
        Crear una Cuenta
      </h2>
      <p class="mt-1 text-sm text-stone-600">
        Regístrate para reservar tus citas en {{ nombreBarberia }}
      </p>
    </div>

    <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
      <div class="bg-white py-8 px-6 shadow-md rounded-xl border border-[#E3DCCB] sm:px-10">
        <!-- Banner Informativo Contextual si viene de intentar reservar o ruta protegida -->
        <div
          v-if="route.query.redirect"
          class="mb-6 p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3"
          data-testid="banner-contexto-registro"
        >
          <Scissors class="w-5 h-5 text-[#7A1F2B] shrink-0 mt-0.5" />
          <div>
            <p class="font-semibold text-stone-900">Crea tu cuenta</p>
            <p class="mt-0.5 text-xs text-stone-600">
              Solo te tomará un minuto para confirmar y asegurar tu cita en {{ nombreBarberia }}.
            </p>
          </div>
        </div>

        <!-- Banner de Error Global -->
        <div
          v-if="errorMessage || authStore.error"
          class="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3"
          role="alert"
        >
          <AlertCircle class="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p class="font-medium">Error de registro</p>
            <p class="mt-0.5 text-xs text-red-700">
              {{ errorMessage || authStore.error }}
            </p>
          </div>
        </div>

        <!-- Banner de Éxito -->
        <div
          v-if="successMessage"
          class="mb-6 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-3"
        >
          <CheckCircle2 class="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p class="font-medium">{{ successMessage }}</p>
          </div>
        </div>

        <form @submit.prevent="onSubmit" class="space-y-4" novalidate>
          <!-- Campo Nombre -->
          <div>
            <label for="nombre" class="block text-sm font-medium text-[#1B1918]">
              Nombre completo
            </label>
            <div class="mt-1">
              <input
                id="nombre"
                v-model="nombre"
                type="text"
                autocomplete="name"
                required
                placeholder="Juan Pérez"
                class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                :class="{ 'border-red-500 focus:ring-red-500/20': nombreError }"
              />
            </div>
            <p v-if="nombreError" class="mt-1 text-xs text-red-600">
              {{ nombreError }}
            </p>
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
                autocomplete="email"
                required
                placeholder="ejemplo@correo.com"
                class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                :class="{ 'border-red-500 focus:ring-red-500/20': emailError }"
              />
            </div>
            <p v-if="emailError" class="mt-1 text-xs text-red-600">
              {{ emailError }}
            </p>
          </div>

          <!-- Campo Teléfono -->
          <div>
            <label for="telefono" class="block text-sm font-medium text-[#1B1918]">
              Teléfono / Celular <span class="text-xs text-stone-500 font-normal">(Opcional, ej. +51987654321)</span>
            </label>
            <div class="mt-1">
              <input
                id="telefono"
                v-model="telefono"
                type="tel"
                autocomplete="tel"
                placeholder="+51987654321"
                class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                :class="{ 'border-red-500 focus:ring-red-500/20': telefonoError }"
              />
            </div>
            <p v-if="telefonoError" class="mt-1 text-xs text-red-600">
              {{ telefonoError }}
            </p>
          </div>

          <!-- Campo Contraseña -->
          <div>
            <label for="password" class="block text-sm font-medium text-[#1B1918]">
              Contraseña
            </label>
            <div class="mt-1">
              <input
                id="password"
                v-model="password"
                type="password"
                autocomplete="new-password"
                required
                placeholder="Mínimo 8 caracteres"
                class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                :class="{ 'border-red-500 focus:ring-red-500/20': passwordError }"
              />
            </div>
            <p v-if="passwordError" class="mt-1 text-xs text-red-600">
              {{ passwordError }}
            </p>
          </div>

          <!-- Botón Submit -->
          <div class="pt-2">
            <button
              type="submit"
              :disabled="isSubmitting || authStore.loading"
              class="w-full flex justify-center items-center gap-2 rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#5E1620] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B] disabled:opacity-60 disabled:cursor-not-allowed transition-colors min-h-[44px]"
            >
              <Loader2 v-if="isSubmitting || authStore.loading" class="w-4 h-4 animate-spin" />
              <span>{{ isSubmitting || authStore.loading ? 'Registrando...' : 'Crear Cuenta' }}</span>
            </button>
          </div>
        </form>

        <!-- Divisor y Botón de Google -->
        <div class="mt-6">
          <div class="relative flex items-center justify-center my-4">
            <div class="w-full border-t border-[#E3DCCB]"></div>
            <span class="bg-white px-3 text-xs text-stone-500 uppercase font-medium absolute">O</span>
          </div>

          <BotonGoogle />
        </div>

        <div class="mt-6 text-center border-t border-[#E3DCCB] pt-4">
          <p class="text-sm text-stone-600">
            ¿Ya tienes una cuenta?
            <router-link
              :to="{ path: '/login', query: route.query.redirect ? { redirect: route.query.redirect } : undefined }"
              class="font-semibold text-[#7A1F2B] hover:text-[#5E1620] underline ml-1"
            >
              Inicia sesión aquí
            </router-link>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
