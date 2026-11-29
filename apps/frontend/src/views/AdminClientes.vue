<template>
  <AdminLayout>
    <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <!-- Encabezado de Página -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-semibold uppercase tracking-wider mb-2">
            <Users class="w-3.5 h-3.5" />
            <span>F-38 / T-069 • Panel Administrativo</span>
          </div>
          <h1 class="text-3xl font-display font-bold tracking-tight text-ink-marketing">
            Gestión de Clientes
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Supervisa, busca y administra el acceso de las cuentas de clientes del sistema.
          </p>
        </div>

        <!-- Botones de Acceso Rápido -->
        <div class="flex items-center gap-3">
          <RouterLink
            to="/admin/reservas"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-surface-marketing border border-border-marketing hover:bg-white/5 text-ink-marketing transition-colors shadow-sm min-h-[44px]"
            data-test="link-ir-reservas"
          >
            <CalendarDays class="w-4 h-4 text-accent" />
            <span>Ver Reservas</span>
          </RouterLink>
        </div>
      </div>

      <!-- Barra de Métricas Resumen -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="metricas-clientes">
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent shrink-0">
            <Users class="w-5 h-5" />
          </div>
          <div>
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Total Clientes</p>
            <p class="text-2xl font-bold font-display text-ink-marketing" data-test="metrica-total-clientes">
              {{ resumenData.total }}
            </p>
          </div>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <UserCheck class="w-5 h-5" />
          </div>
          <div>
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Clientes Activos</p>
            <p class="text-2xl font-bold font-display text-emerald-400" data-test="metrica-clientes-activos">
              {{ resumenData.activos }}
            </p>
          </div>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
            <UserX class="w-5 h-5" />
          </div>
          <div>
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Desactivados</p>
            <p class="text-2xl font-bold font-display text-rose-400" data-test="metrica-clientes-inactivos">
              {{ resumenData.inactivos }}
            </p>
          </div>
        </div>
      </div>

      <!-- Barra de Filtros Interactiva -->
      <div class="bg-surface-marketing border border-border-marketing rounded-3xl p-5 space-y-4 shadow-sm" data-test="filtros-clientes-card">
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <!-- Búsqueda Textual -->
          <div class="sm:col-span-6 relative">
            <Search class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-marketing" />
            <input
              type="text"
              v-model="filtroBusqueda"
              @keyup.enter="aplicarFiltros"
              placeholder="Buscar por nombre, correo electrónico o teléfono..."
              class="w-full bg-bg-marketing border border-border-marketing rounded-xl pl-10 pr-3 py-2 text-xs text-ink-marketing placeholder:text-muted-marketing/60 focus:outline-none focus:border-accent min-h-[42px]"
              data-test="input-busqueda-clientes"
              data-testid="input-busqueda-clientes"
            />
          </div>

          <!-- Filtro por Estado -->
          <div class="sm:col-span-3">
            <select
              v-model="filtroEstado"
              @change="aplicarFiltros"
              class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer min-h-[42px]"
              data-test="select-estado-cliente"
              data-testid="select-estado-cliente"
            >
              <option value="TODOS">Todos los Estados</option>
              <option value="ACTIVOS">Solo Activos</option>
              <option value="INACTIVOS">Solo Desactivados</option>
            </select>
          </div>

          <!-- Botones de Acción de Filtro -->
          <div class="sm:col-span-3 flex items-center gap-2">
            <button
              type="button"
              @click="limpiarFiltros"
              class="flex-1 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors cursor-pointer min-h-[42px]"
              data-test="btn-limpiar-filtros"
            >
              Limpiar
            </button>
            <button
              type="button"
              @click="aplicarFiltros"
              class="flex-1 px-4 py-2 rounded-xl bg-accent hover:bg-accent/90 text-bg-marketing text-xs font-bold transition-colors cursor-pointer min-h-[42px]"
              data-test="btn-buscar-clientes"
            >
              Buscar
            </button>
          </div>
        </div>
      </div>

      <!-- Feedback de Acción -->
      <div
        v-if="mensajeExito"
        class="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-300 font-semibold text-xs flex items-center justify-between"
      >
        <span>{{ mensajeExito }}</span>
        <button @click="mensajeExito = ''" class="text-emerald-400 hover:text-emerald-200">
          <X class="w-4 h-4" />
        </button>
      </div>

      <div
        v-if="mensajeError"
        class="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 font-semibold text-xs flex items-center justify-between"
      >
        <span>{{ mensajeError }}</span>
        <button @click="mensajeError = ''" class="text-rose-400 hover:text-rose-200">
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="py-20 text-center space-y-3" data-testid="cargando-clientes">
        <Loader2 class="w-8 h-8 text-accent animate-spin mx-auto" />
        <p class="text-xs text-muted-marketing font-medium">Cargando directorio de clientes...</p>
      </div>

      <!-- Estado de Error -->
      <div v-else-if="errorCarga" class="bg-surface-marketing border border-rose-500/30 rounded-3xl p-10 text-center space-y-4" data-testid="error-clientes">
        <AlertCircle class="w-10 h-10 text-rose-400 mx-auto" />
        <div class="space-y-1">
          <p class="text-base font-bold text-ink-marketing">Error al obtener los clientes</p>
          <p class="text-xs text-muted-marketing">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarClientes"
          class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-white/5 text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Reintentar</span>
        </button>
      </div>

      <!-- Listado de Clientes -->
      <div v-else class="space-y-4">
        <!-- Estado Vacío -->
        <div
          v-if="clientes.length === 0"
          class="bg-surface-marketing border border-border-marketing rounded-3xl p-12 text-center space-y-4"
          data-test="clientes-vacio"
        >
          <div class="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent mx-auto">
            <Users class="w-6 h-6" />
          </div>
          <div class="space-y-1">
            <h3 class="text-base font-bold text-ink-marketing">No se encontraron clientes</h3>
            <p class="text-xs text-muted-marketing">
              Intenta cambiando los términos de búsqueda o el filtro de estado.
            </p>
          </div>
          <button
            type="button"
            @click="limpiarFiltros"
            class="px-4 py-2 rounded-xl bg-accent text-bg-marketing text-xs font-bold cursor-pointer hover:bg-accent/90 transition-all min-h-[44px]"
          >
            Ver todos los clientes
          </button>
        </div>

        <!-- Tabla Desktop (≥ md) -->
        <div v-else class="hidden md:block bg-surface-marketing border border-border-marketing rounded-3xl overflow-hidden shadow-sm" data-test="tabla-desktop-clientes">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="border-b border-border-marketing bg-bg-marketing/40 text-muted-marketing uppercase text-[10px] font-bold tracking-wider">
                <th class="py-3.5 px-4">Cliente</th>
                <th class="py-3.5 px-4">Contacto</th>
                <th class="py-3.5 px-4">Historial Citas</th>
                <th class="py-3.5 px-4">Fecha Registro</th>
                <th class="py-3.5 px-4">Estado</th>
                <th class="py-3.5 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-marketing/40">
              <tr
                v-for="cliente in clientes"
                :key="cliente.id"
                class="hover:bg-white/[0.02] transition-colors"
                :data-test="`fila-cliente-${cliente.id}`"
              >
                <!-- Nombre y Avatar -->
                <td class="py-3.5 px-4">
                  <div class="flex items-center gap-3">
                    <div
                      class="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
                      :class="cliente.activo ? 'bg-accent/15 text-accent border border-accent/20' : 'bg-rose-500/15 text-rose-400 border border-rose-500/20'"
                    >
                      {{ cliente.nombre.charAt(0).toUpperCase() }}
                    </div>
                    <div>
                      <p class="font-bold text-ink-marketing text-sm" :data-test="`nombre-cliente-${cliente.id}`">
                        {{ cliente.nombre }}
                      </p>
                      <p class="text-[10px] font-mono text-muted-marketing truncate max-w-[200px]">{{ cliente.id }}</p>
                    </div>
                  </div>
                </td>

                <!-- Contacto -->
                <td class="py-3.5 px-4 space-y-0.5">
                  <div class="flex items-center gap-1.5 text-ink-marketing">
                    <Mail class="w-3.5 h-3.5 text-muted-marketing shrink-0" />
                    <span>{{ cliente.email }}</span>
                  </div>
                  <div v-if="cliente.telefono" class="flex items-center gap-1.5 text-muted-marketing font-mono text-[11px]">
                    <Phone class="w-3 h-3 shrink-0" />
                    <span>{{ cliente.telefono }}</span>
                  </div>
                </td>

                <!-- Historial Citas -->
                <td class="py-3.5 px-4">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-bg-marketing border border-border-marketing text-ink-marketing">
                    <Calendar class="w-3.5 h-3.5 text-accent" />
                    <span>{{ cliente.totalReservas }} {{ cliente.totalReservas === 1 ? 'cita' : 'citas' }}</span>
                  </span>
                </td>

                <!-- Fecha de Registro -->
                <td class="py-3.5 px-4 font-mono text-muted-marketing">
                  {{ cliente.createdAt.slice(0, 10) }}
                </td>

                <!-- Estado (Badge) -->
                <td class="py-3.5 px-4">
                  <span
                    v-if="cliente.activo"
                    class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                    :data-test="`badge-activo-${cliente.id}`"
                  >
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>Activo</span>
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30"
                    :data-test="`badge-inactivo-${cliente.id}`"
                  >
                    <span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                    <span>Desactivado</span>
                  </span>
                </td>

                <!-- Acción -->
                <td class="py-3.5 px-4 text-right">
                  <button
                    v-if="cliente.activo"
                    type="button"
                    @click="abrirConfirmacion(cliente, 'desactivar')"
                    class="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold transition-all cursor-pointer min-h-[36px]"
                    :data-test="`btn-desactivar-${cliente.id}`"
                  >
                    Desactivar
                  </button>
                  <button
                    v-else
                    type="button"
                    @click="abrirConfirmacion(cliente, 'activar')"
                    class="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer min-h-[36px]"
                    :data-test="`btn-activar-${cliente.id}`"
                  >
                    Reactivar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Cards Mobile (< md) -->
        <div class="block md:hidden space-y-3" data-test="cards-mobile-clientes">
          <div
            v-for="cliente in clientes"
            :key="`mobile-${cliente.id}`"
            class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 space-y-3 shadow-sm"
            :data-test="`card-mobile-${cliente.id}`"
          >
            <div class="flex items-center justify-between pb-2 border-b border-border-marketing/60">
              <div class="flex items-center gap-2.5">
                <div
                  class="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
                  :class="cliente.activo ? 'bg-accent/15 text-accent' : 'bg-rose-500/15 text-rose-400'"
                >
                  {{ cliente.nombre.charAt(0).toUpperCase() }}
                </div>
                <p class="font-bold text-ink-marketing text-sm">{{ cliente.nombre }}</p>
              </div>

              <span
                v-if="cliente.activo"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
              >
                Activo
              </span>
              <span
                v-else
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30"
              >
                Desactivado
              </span>
            </div>

            <div class="space-y-1.5 text-xs">
              <div class="flex justify-between">
                <span class="text-muted-marketing">Email:</span>
                <span class="text-ink-marketing text-right">{{ cliente.email }}</span>
              </div>
              <div v-if="cliente.telefono" class="flex justify-between">
                <span class="text-muted-marketing">Teléfono:</span>
                <span class="font-mono text-ink-marketing text-right">{{ cliente.telefono }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted-marketing">Total Citas:</span>
                <span class="font-bold text-accent text-right">{{ cliente.totalReservas }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted-marketing">Registrado:</span>
                <span class="font-mono text-muted-marketing text-right">{{ cliente.createdAt.slice(0, 10) }}</span>
              </div>
            </div>

            <button
              v-if="cliente.activo"
              type="button"
              @click="abrirConfirmacion(cliente, 'desactivar')"
              class="w-full py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
            >
              Desactivar Cuenta
            </button>
            <button
              v-else
              type="button"
              @click="abrirConfirmacion(cliente, 'activar')"
              class="w-full py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
            >
              Reactivar Cuenta
            </button>
          </div>
        </div>

        <!-- Paginación -->
        <div v-if="totalPaginas > 1" class="flex items-center justify-between bg-surface-marketing border border-border-marketing rounded-2xl px-4 py-3 shadow-sm">
          <p class="text-xs text-muted-marketing font-medium">
            Página <span class="font-bold text-ink-marketing">{{ paginaActual }}</span> de <span class="font-bold text-ink-marketing">{{ totalPaginas }}</span> ({{ totalRegistros }} clientes)
          </p>

          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="paginaActual <= 1"
              @click="cambiarPagina(paginaActual - 1)"
              class="p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 border border-border-marketing disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
              data-test="btn-pagina-anterior"
            >
              <ChevronLeft class="w-4 h-4" />
            </button>

            <button
              type="button"
              :disabled="paginaActual >= totalPaginas"
              @click="cambiarPagina(paginaActual + 1)"
              class="p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 border border-border-marketing disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
              data-test="btn-pagina-siguiente"
            >
              <ChevronRight class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal de Confirmación para Desactivar / Activar -->
    <div
      v-if="modalConfirmacionAbierto && clienteSeleccionado"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      data-testid="modal-confirmacion-cliente"
    >
      <div class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-6 relative">
        <button
          type="button"
          @click="modalConfirmacionAbierto = false"
          class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          <X class="w-5 h-5" />
        </button>

        <div class="space-y-2">
          <div
            class="w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-bold"
            :class="accionTipo === 'desactivar' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'"
          >
            <UserX v-if="accionTipo === 'desactivar'" class="w-6 h-6" />
            <UserCheck v-else class="w-6 h-6" />
          </div>

          <h2 class="font-display text-xl text-ink-marketing font-bold">
            {{ accionTipo === 'desactivar' ? '¿Desactivar cuenta de cliente?' : '¿Reactivar cuenta de cliente?' }}
          </h2>

          <p class="text-xs text-muted-marketing leading-relaxed">
            <span v-if="accionTipo === 'desactivar'">
              El cliente <strong class="text-ink-marketing">{{ clienteSeleccionado.nombre }}</strong> (<span class="font-mono">{{ clienteSeleccionado.email }}</span>) no podrá volver a iniciar sesión. Sus reservas históricas y referencias permanecerán intactas (RN-08).
            </span>
            <span v-else>
              El cliente <strong class="text-ink-marketing">{{ clienteSeleccionado.nombre }}</strong> recuperará el acceso para iniciar sesión y agendar nuevas citas.
            </span>
          </p>
        </div>

        <div class="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            @click="modalConfirmacionAbierto = false"
            :disabled="procesandoAccion"
            class="px-4 py-2.5 rounded-xl text-xs font-bold text-ink-marketing bg-surface-marketing border border-border-marketing hover:bg-white/5 cursor-pointer min-h-[44px]"
          >
            Cancelar
          </button>

          <button
            type="button"
            @click="ejecutarAccion"
            :disabled="procesandoAccion"
            class="px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer min-h-[44px] flex items-center gap-2"
            :class="accionTipo === 'desactivar' ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'"
            data-test="btn-confirmar-accion"
          >
            <Loader2 v-if="procesandoAccion" class="w-4 h-4 animate-spin" />
            <span>{{ accionTipo === 'desactivar' ? 'Sí, Desactivar' : 'Sí, Reactivar' }}</span>
          </button>
        </div>
      </div>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  Users,
  UserCheck,
  UserX,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Loader2,
  Calendar,
  CalendarDays,
  Mail,
  Phone,
  X,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import type {
  ItemClienteAdminDto,
  ResumenClientesAdminDto,
} from '@barberia-sodix/shared';

const cargando = ref(true);
const errorCarga = ref(false);
const errorMensaje = ref('');

const clientes = ref<ItemClienteAdminDto[]>([]);
const totalRegistros = ref(0);
const paginaActual = ref(1);
const totalPaginas = ref(1);
const limitePorPagina = ref(20);

const resumenData = ref<ResumenClientesAdminDto>({
  total: 0,
  activos: 0,
  inactivos: 0,
});

// Filtros
const filtroBusqueda = ref('');
const filtroEstado = ref<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('TODOS');

// Modales & Acciones
const modalConfirmacionAbierto = ref(false);
const clienteSeleccionado = ref<ItemClienteAdminDto | null>(null);
const accionTipo = ref<'desactivar' | 'activar'>('desactivar');
const procesandoAccion = ref(false);
const mensajeExito = ref('');
const mensajeError = ref('');

const cargarClientes = async () => {
  cargando.value = true;
  errorCarga.value = false;
  errorMensaje.value = '';

  try {
    const params = new URLSearchParams();
    if (filtroBusqueda.value.trim()) {
      params.set('busqueda', filtroBusqueda.value.trim());
    }
    if (filtroEstado.value && filtroEstado.value !== 'TODOS') {
      params.set('estado', filtroEstado.value);
    }
    params.set('pagina', paginaActual.value.toString());
    params.set('limite', limitePorPagina.value.toString());

    const res = await fetch(`/api/admin/clientes?${params.toString()}`);
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al obtener la lista de clientes.');
    }

    clientes.value = data.clientes || [];
    totalRegistros.value = data.total || 0;
    paginaActual.value = data.pagina || 1;
    totalPaginas.value = data.totalPaginas || 1;
    if (data.resumen) {
      resumenData.value = data.resumen;
    }
  } catch (err: any) {
    errorCarga.value = true;
    errorMensaje.value = err?.message || 'Error al conectar con el servidor.';
  } finally {
    cargando.value = false;
  }
};

const aplicarFiltros = () => {
  paginaActual.value = 1;
  cargarClientes();
};

const limpiarFiltros = () => {
  filtroBusqueda.value = '';
  filtroEstado.value = 'TODOS';
  paginaActual.value = 1;
  cargarClientes();
};

const cambiarPagina = (nuevaPagina: number) => {
  if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas.value) {
    paginaActual.value = nuevaPagina;
    cargarClientes();
  }
};

const abrirConfirmacion = (cliente: ItemClienteAdminDto, accion: 'desactivar' | 'activar') => {
  clienteSeleccionado.value = cliente;
  accionTipo.value = accion;
  modalConfirmacionAbierto.value = true;
};

const ejecutarAccion = async () => {
  if (!clienteSeleccionado.value) return;
  procesandoAccion.value = true;
  mensajeExito.value = '';
  mensajeError.value = '';

  const endpoint = `/api/admin/clientes/${clienteSeleccionado.value.id}/${accionTipo.value}`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || `Error al ${accionTipo.value} el cliente.`);
    }

    mensajeExito.value = accionTipo.value === 'desactivar'
      ? `La cuenta de ${clienteSeleccionado.value.nombre} fue desactivada exitosamente.`
      : `La cuenta de ${clienteSeleccionado.value.nombre} fue reactivada exitosamente.`;

    modalConfirmacionAbierto.value = false;
    await cargarClientes();
  } catch (err: any) {
    mensajeError.value = err?.message || `No se pudo completar la acción.`;
  } finally {
    procesandoAccion.value = false;
  }
};

onMounted(() => {
  cargarClientes();
});
</script>
