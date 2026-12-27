<template>
  <AdminLayout>
    <div class="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 w-full">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-marketing/60 pb-5">
        <div>
          <h1 class="font-display text-2xl sm:text-3xl tracking-wide text-ink-marketing font-bold uppercase flex items-center gap-2.5">
            <Building2 class="w-7 h-7 text-accent" />
            <span>Panel SaaS — Barberías</span>
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Administra todas las barberías registradas en la plataforma y da de alta nuevos clientes en 1 minuto.
          </p>
        </div>

        <button
          type="button"
          @click="modalAbierto = true"
          class="px-5 py-2.5 rounded-xl bg-accent text-bg-marketing font-bold text-xs hover:bg-accent/90 cursor-pointer"
        >
          + Nueva Barbería
        </button>
      </div>

      <div v-if="error" class="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
        {{ error }}
      </div>

      <div class="bg-surface-marketing border border-border-marketing rounded-2xl overflow-hidden">
        <div v-if="cargando" class="p-8 text-center text-sm text-muted-marketing">
          Cargando barberías...
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-bg-marketing/60 text-muted-marketing uppercase text-[10px] tracking-wider">
              <tr>
                <th class="py-3 px-4">Barbería</th>
                <th class="py-3 px-4">URL Pública</th>
                <th class="py-3 px-4">Barberos</th>
                <th class="py-3 px-4">Usuarios</th>
                <th class="py-3 px-4">Reservas</th>
                <th class="py-3 px-4">Estado</th>
                <th class="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-marketing/40">
              <tr v-for="b in barberias" :key="b.id" class="hover:bg-white/[0.02]">
                <td class="py-3 px-4">
                  <div class="flex items-center gap-2.5">
                    <span class="w-3 h-3 rounded-full shrink-0" :style="{ backgroundColor: b.colorAcento }"></span>
                    <div>
                      <p class="font-bold text-ink-marketing">{{ b.nombre }}</p>
                      <p class="text-[11px] text-muted-marketing">{{ b.emailContacto || 'Sin email' }}</p>
                    </div>
                  </div>
                </td>
                <td class="py-3 px-4 font-mono">
                  <a :href="`/b/${b.slug}`" target="_blank" class="text-accent hover:underline">/b/{{ b.slug }}</a>
                </td>
                <td class="py-3 px-4 font-mono">{{ b.totalBarberos }}</td>
                <td class="py-3 px-4 font-mono">{{ b.totalUsuarios }}</td>
                <td class="py-3 px-4 font-mono">{{ b.totalReservas }}</td>
                <td class="py-3 px-4">
                  <span
                    class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                    :class="b.activa ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'"
                  >
                    {{ b.activa ? 'ACTIVA' : 'INACTIVA' }}
                  </span>
                </td>
                <td class="py-3 px-4 text-right">
                  <button
                    type="button"
                    @click="toggleEstado(b)"
                    class="px-3 py-1.5 rounded-lg text-[11px] font-bold border border-border-marketing bg-bg-marketing hover:bg-white/5 cursor-pointer"
                  >
                    {{ b.activa ? 'Suspender' : 'Activar' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal Crear Barbería -->
      <div v-if="modalAbierto" class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
        <form @submit.prevent="crearBarberia" class="bg-surface-marketing border border-border-marketing rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
          <h2 class="font-display text-lg font-bold text-ink-marketing">Dar de alta nueva Barbería</h2>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1">
              <label class="text-xs font-bold text-ink-marketing">Nombre comercial *</label>
              <input v-model="form.nombre" required placeholder="Barbería Reyes" class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3 py-2 text-xs text-ink-marketing" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-bold text-ink-marketing">Slug URL *</label>
              <input v-model="form.slug" required pattern="[a-z0-9-]+" placeholder="barberia-reyes" class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3 py-2 text-xs font-mono text-ink-marketing" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1">
              <label class="text-xs font-bold text-ink-marketing">Nombre del Admin *</label>
              <input v-model="form.adminNombre" required placeholder="Juan Reyes" class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3 py-2 text-xs text-ink-marketing" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-bold text-ink-marketing">Teléfono del Admin *</label>
              <input v-model="form.adminTelefono" required placeholder="987654321" class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3 py-2 text-xs font-mono text-ink-marketing" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1">
              <label class="text-xs font-bold text-ink-marketing">Email del Admin *</label>
              <input v-model="form.adminEmail" type="email" required placeholder="admin@reyes.com" class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3 py-2 text-xs text-ink-marketing" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-bold text-ink-marketing">Contraseña inicial *</label>
              <input v-model="form.adminPassword" type="password" required minlength="8" class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3 py-2 text-xs text-ink-marketing" />
            </div>
          </div>

          <div v-if="errorCrear" class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {{ errorCrear }}
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <button type="button" @click="modalAbierto = false" class="px-4 py-2 rounded-xl text-xs font-bold bg-bg-marketing border border-border-marketing cursor-pointer">
              Cancelar
            </button>
            <button type="submit" :disabled="guardando" class="px-5 py-2 rounded-xl text-xs font-bold bg-accent text-bg-marketing disabled:opacity-50 cursor-pointer">
              {{ guardando ? 'Creando...' : 'Crear Barbería' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Building2 } from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import type { BarberiaSuperAdminItemDto } from '@barberia-sodix/shared';

const cargando = ref(false);
const error = ref('');
const barberias = ref<BarberiaSuperAdminItemDto[]>([]);
const modalAbierto = ref(false);
const guardando = ref(false);
const errorCrear = ref('');

const form = ref({
  nombre: '',
  slug: '',
  adminNombre: '',
  adminEmail: '',
  adminTelefono: '',
  adminPassword: '',
});

async function cargarBarberias() {
  cargando.value = true;
  error.value = '';
  try {
    const res = await fetch('/api/superadmin/barberias');
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || 'Error al cargar barberías.');
    barberias.value = data;
  } catch (err: any) {
    error.value = err?.message || 'No se pudieron cargar las barberías.';
  } finally {
    cargando.value = false;
  }
}

async function crearBarberia() {
  guardando.value = true;
  errorCrear.value = '';
  try {
    const res = await fetch('/api/superadmin/barberias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form.value),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || 'Error al crear barbería.');
    modalAbierto.value = false;
    form.value = { nombre: '', slug: '', adminNombre: '', adminEmail: '', adminTelefono: '', adminPassword: '' };
    await cargarBarberias();
  } catch (err: any) {
    errorCrear.value = err?.message || 'Error al crear barbería.';
  } finally {
    guardando.value = false;
  }
}

async function toggleEstado(b: BarberiaSuperAdminItemDto) {
  await fetch(`/api/superadmin/barberias/${b.id}/estado`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activa: !b.activa }),
  });
  await cargarBarberias();
}

onMounted(cargarBarberias);
</script>
