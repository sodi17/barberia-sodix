<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useForm, useField } from 'vee-validate';
import { toTypedSchema } from '@vee-validate/zod';
import { loginSchema, type LoginInput } from '@barberia-sodix/shared';
import { useAuthStore } from '../stores/auth';
import { useTenantStore } from '../stores/tenant';
import { AlertCircle, Loader2, Scissors } from 'lucide-vue-next';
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

const { handleSubmit, isSubmitting } = useForm<LoginInput>({
  validationSchema: toTypedSchema(loginSchema),
  initialValues: {
    email: '',
    password: '',
  },
});

const { value: email, errorMessage: emailError } = useField<string>('email');
const { value: password, errorMessage: passwordError } = useField<string>('password');

const onSubmit = handleSubmit(async (values) => {
  errorMessage.value = null;
  authStore.clearError();

  try {
    const user = await authStore.login(values);

    // Redirección posterior al login exitoso
    const redirectPath = (route.query.redirect as string) || null;
    if (redirectPath) {
      router.push(redirectPath);
      return;
    }

    if (user.rol === 'PELUQUERO') {
      router.push('/panel/agenda');
    } else {
      router.push(tenantStore?.tenantPath ? tenantStore.tenantPath('/') : '/');
    }
  } catch (err: any) {
    errorMessage.value =
      err?.message || 'Correo o contraseña incorrectos. Por favor, verifique sus datos.';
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
        {{ nombreBarberia }}
      </h2>
      <p class="mt-1 text-sm text-stone-600">
        Inicia sesión para gestionar tus citas
      </p>
    </div>

    <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
      <div class="bg-white py-8 px-6 shadow-md rounded-xl border border-[#E3DCCB] sm:px-10">
        <!-- Banner Informativo Contextual si viene de intentar reservar o ruta protegida -->
        <div
          v-if="route.query.redirect"
          class="mb-6 p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3"
          data-testid="banner-contexto-login"
        >
          <Scissors class="w-5 h-5 text-[#7A1F2B] shrink-0 mt-0.5" />
          <div>
            <p class="font-semibold text-stone-900">Acceso a tu cuenta</p>
            <p class="mt-0.5 text-xs text-stone-600">
              Inicia sesión o crea una cuenta para continuar con tu reserva y gestionar tus citas.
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
            <p class="font-medium">Error de inicio de sesión</p>
            <p class="mt-0.5 text-xs text-red-700">
              {{ errorMessage || authStore.error }}
            </p>
          </div>
        </div>

        <form @submit.prevent="onSubmit" class="space-y-5" novalidate>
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
                autocomplete="current-password"
                required
                placeholder="••••••••"
                class="block w-full rounded-lg border border-[#E3DCCB] px-3.5 py-2.5 text-[#1B1918] shadow-sm placeholder:text-stone-400 focus:border-[#7A1F2B] focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 sm:text-sm min-h-[44px]"
                :class="{ 'border-red-500 focus:ring-red-500/20': passwordError }"
              />
            </div>
            <p v-if="passwordError" class="mt-1 text-xs text-red-600">
              {{ passwordError }}
            </p>
          </div>

          <!-- Botón Submit -->
          <div>
            <button
              type="submit"
              :disabled="isSubmitting || authStore.loading"
              class="w-full flex justify-center items-center gap-2 rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#5E1620] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B] disabled:opacity-60 disabled:cursor-not-allowed transition-colors min-h-[44px]"
            >
              <Loader2 v-if="isSubmitting || authStore.loading" class="w-4 h-4 animate-spin" />
              <span>{{ isSubmitting || authStore.loading ? 'Ingresando...' : 'Iniciar Sesión' }}</span>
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
            ¿No tienes una cuenta?
            <router-link
              :to="{ path: '/registro', query: route.query.redirect ? { redirect: route.query.redirect } : undefined }"
              class="font-semibold text-[#7A1F2B] hover:text-[#5E1620] underline ml-1"
            >
              Regístrate aquí
            </router-link>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
