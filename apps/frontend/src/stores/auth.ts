import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { LoginInput, RegisterInput } from '@barberia-sodix/shared';
import { apiFetch, ApiError } from '../lib/api';

export interface UsuarioSesion {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  rol: 'CLIENTE' | 'PELUQUERO' | 'ADMINISTRADOR' | 'SUPER_ADMIN';
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<UsuarioSesion | null>(null);
  const loading = ref<boolean>(false);
  const initialized = ref<boolean>(false);
  const error = ref<string | null>(null);

  const isAuthenticated = computed(() => user.value !== null);
  const userRol = computed(() => user.value?.rol || null);

  function setUser(userData: UsuarioSesion | null) {
    user.value = userData;
    initialized.value = true;
  }

  function clearError() {
    error.value = null;
  }

  async function fetchPerfil(): Promise<UsuarioSesion | null> {
    try {
      const response = await apiFetch<UsuarioSesion>('/perfil');
      user.value = response;
      return response;
    } catch {
      user.value = null;
      return null;
    } finally {
      initialized.value = true;
    }
  }

  async function login(credentials: LoginInput): Promise<UsuarioSesion> {
    loading.value = true;
    error.value = null;
    try {
      const response = await apiFetch<UsuarioSesion>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });
      user.value = response;
      initialized.value = true;
      return response;
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        error.value = err.message;
      } else {
        error.value = 'Ocurrió un error inesperado al iniciar sesión.';
      }
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function registro(data: RegisterInput): Promise<UsuarioSesion> {
    loading.value = true;
    error.value = null;
    try {
      const response = await apiFetch<UsuarioSesion>('/auth/registro', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return response;
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        error.value = err.message;
      } else {
        error.value = 'Ocurrió un error inesperado al crear la cuenta.';
      }
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function logout(): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      await apiFetch<{ message: string }>('/auth/logout', {
        method: 'POST',
      });
    } catch {
      // Ignorar errores en logout
    } finally {
      user.value = null;
      initialized.value = true;
      loading.value = false;
    }
  }

  return {
    user,
    loading,
    initialized,
    error,
    isAuthenticated,
    userRol,
    setUser,
    clearError,
    fetchPerfil,
    login,
    registro,
    logout,
  };
});
