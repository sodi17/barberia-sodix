<template>
  <AdminLayout>
    <div class="py-8 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full space-y-8" data-testid="admin-servicios-view">
      <!-- Toast de Notificación -->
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
          <CheckCircle v-if="toastTipo === 'exito'" class="w-5 h-5 text-emerald-400 shrink-0" />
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

      <!-- Encabezado de la Sección -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider mb-1">
            <ShieldCheck class="w-4 h-4 text-accent" />
            <span>Panel de Administración</span>
          </div>
          <h1 class="font-display text-3xl sm:text-4xl text-ink-marketing tracking-wider uppercase font-bold" data-testid="titulo-admin-servicios">
            Catálogo de Servicios
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Gestiona los servicios de la barbería, define precios, duración estimada y disponibilidad para el público.
          </p>
        </div>

        <button
          type="button"
          @click="abrirModalCreacion"
          class="inline-flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2.5 rounded-2xl transition-all shadow-md shadow-accent/20 hover:shadow-accent/40 cursor-pointer text-sm self-start sm:self-auto"
          data-testid="btn-nuevo-servicio"
        >
          <Plus class="w-4 h-4 stroke-[3]" />
          <span>Nuevo Servicio</span>
        </button>
      </div>

      <!-- Tarjetas de Métricas Rápidas -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4" data-testid="metricas-servicios">
        <div class="bg-surface-marketing/80 border border-border-marketing/80 p-4 rounded-2xl space-y-1">
          <div class="flex items-center justify-between text-muted-marketing text-xs font-medium">
            <span>Total Servicios</span>
            <Scissors class="w-4 h-4 text-accent" />
          </div>
          <p class="text-2xl font-display font-bold text-ink-marketing" data-testid="metrica-total">
            {{ servicios.length }}
          </p>
        </div>

        <div class="bg-surface-marketing/80 border border-border-marketing/80 p-4 rounded-2xl space-y-1">
          <div class="flex items-center justify-between text-muted-marketing text-xs font-medium">
            <span>Servicios Activos</span>
            <CheckCircle2 class="w-4 h-4 text-emerald-400" />
          </div>
          <p class="text-2xl font-display font-bold text-emerald-400" data-testid="metrica-activos">
            {{ totalActivos }}
          </p>
        </div>

        <div class="bg-surface-marketing/80 border border-border-marketing/80 p-4 rounded-2xl space-y-1">
          <div class="flex items-center justify-between text-muted-marketing text-xs font-medium">
            <span>Inactivos</span>
            <XCircle class="w-4 h-4 text-rose-400" />
          </div>
          <p class="text-2xl font-display font-bold text-rose-400" data-testid="metrica-inactivos">
            {{ totalInactivos }}
          </p>
        </div>

        <div class="bg-surface-marketing/80 border border-border-marketing/80 p-4 rounded-2xl space-y-1">
          <div class="flex items-center justify-between text-muted-marketing text-xs font-medium">
            <span>Precio Promedio</span>
            <Coins class="w-4 h-4 text-accent" />
          </div>
          <p class="text-2xl font-display font-bold text-ink-marketing" data-testid="metrica-precio-promedio">
            S/ {{ precioPromedio.toFixed(2) }}
          </p>
        </div>
      </div>

      <!-- Barra de Búsqueda y Filtros -->
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface-marketing/60 border border-border-marketing/60 p-4 rounded-2xl">
        <!-- Buscador -->
        <div class="relative flex-1 max-w-md">
          <input
            type="text"
            v-model="busqueda"
            placeholder="Buscar por nombre o descripción..."
            class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-10 pr-4 py-2 text-xs text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent"
            data-testid="input-buscar-servicio"
          />
          <Search class="w-4 h-4 text-muted-marketing absolute left-3.5 top-2.5 pointer-events-none" />
        </div>

        <!-- Filtro por Estado -->
        <div class="flex items-center gap-2">
          <span class="text-xs text-muted-marketing font-semibold shrink-0">Filtrar:</span>
          <select
            v-model="filtroEstado"
            class="bg-bg-marketing border border-border-marketing/80 rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer"
            data-testid="select-filtro-estado"
          >
            <option value="TODOS">Todos (Activos e Inactivos)</option>
            <option value="ACTIVOS">Solo Activos</option>
            <option value="INACTIVOS">Solo Inactivos</option>
          </select>
        </div>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="skeleton-servicios">
        <div v-for="i in 6" :key="i" class="h-44 bg-surface-marketing/50 border border-border-marketing rounded-2xl animate-pulse"></div>
      </div>

      <!-- Error de Carga -->
      <div v-else-if="errorCarga" class="bg-surface-marketing/40 border border-rose-500/30 rounded-3xl p-10 text-center space-y-4" data-testid="error-servicios">
        <AlertCircle class="w-10 h-10 text-rose-400 mx-auto" />
        <div class="space-y-1">
          <p class="text-base font-bold text-ink-marketing">No se pudo cargar la lista de servicios</p>
          <p class="text-xs text-muted-marketing">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarServicios"
          class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Reintentar</span>
        </button>
      </div>

      <!-- Sin Servicios Coincidentes -->
      <div v-else-if="serviciosFiltrados.length === 0" class="bg-surface-marketing/40 border border-border-marketing/60 rounded-3xl p-12 text-center space-y-3" data-testid="vacio-servicios">
        <Scissors class="w-10 h-10 text-muted-marketing mx-auto opacity-50" />
        <p class="text-base font-bold text-ink-marketing">No se encontraron servicios</p>
        <p class="text-xs text-muted-marketing">
          {{ servicios.length === 0 ? 'Aún no se ha registrado ningún servicio en el sistema.' : 'No hay servicios que coincidan con los filtros aplicados.' }}
        </p>
        <button
          v-if="servicios.length === 0"
          type="button"
          @click="abrirModalCreacion"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-accent bg-accent/10 border border-accent/30 px-3.5 py-1.5 rounded-xl hover:bg-accent/20 transition-colors cursor-pointer mt-2"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Crear Primer Servicio</span>
        </button>
      </div>

      <!-- Grid de Servicios -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="lista-servicios">
        <div
          v-for="servicio in serviciosFiltrados"
          :key="servicio.id"
          class="bg-surface-marketing border border-border-marketing/80 hover:border-accent/40 rounded-2xl p-5 flex flex-col justify-between shadow-sm transition-all group"
          :data-testid="`servicio-item-${servicio.id}`"
        >
          <div class="space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div class="space-y-1">
                <h3 class="text-lg font-bold text-ink-marketing group-hover:text-accent transition-colors leading-tight">
                  {{ servicio.nombre }}
                </h3>
                <span
                  class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider"
                  :class="servicio.activo ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'"
                  :data-testid="`badge-estado-${servicio.id}`"
                >
                  <span class="w-1.5 h-1.5 rounded-full" :class="servicio.activo ? 'bg-emerald-400' : 'bg-rose-400'"></span>
                  <span>{{ servicio.activo ? 'Activo' : 'Inactivo' }}</span>
                </span>
              </div>

              <div class="text-right">
                <span class="text-lg font-mono font-bold text-accent">
                  S/ {{ Number(servicio.precio).toFixed(2) }}
                </span>
              </div>
            </div>

            <p class="text-xs text-muted-marketing line-clamp-3 leading-relaxed">
              {{ servicio.descripcion || 'Sin descripción detallada registrada.' }}
            </p>
          </div>

          <div class="pt-4 mt-4 border-t border-border-marketing/50 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-marketing">
            <div class="flex items-center gap-1.5 font-mono">
              <Clock class="w-3.5 h-3.5 text-accent" />
              <span>{{ servicio.duracion_minutos }} min</span>
            </div>

            <!-- Botones de Acción (T-058 / F-30) -->
            <div class="flex items-center gap-2">
              <button
                type="button"
                @click="abrirModalEdicion(servicio)"
                class="inline-flex items-center gap-1 bg-surface-marketing/90 hover:bg-white/10 text-ink-marketing border border-border-marketing/80 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                :data-testid="`btn-editar-servicio-${servicio.id}`"
              >
                <Edit2 class="w-3.5 h-3.5 text-accent" />
                <span>Editar</span>
              </button>

              <button
                type="button"
                @click="toggleEstadoServicio(servicio)"
                :disabled="accionandoId === servicio.id"
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50"
                :class="servicio.activo ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30'"
                :data-testid="`btn-toggle-estado-${servicio.id}`"
              >
                <Loader2 v-if="accionandoId === servicio.id" class="w-3.5 h-3.5 animate-spin" />
                <PowerOff v-else-if="servicio.activo" class="w-3.5 h-3.5" />
                <Power v-else class="w-3.5 h-3.5" />
                <span>{{ servicio.activo ? 'Desactivar' : 'Reactivar' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal de Creación de Servicio (F-30, T-057) -->
    <div
      v-if="modalCreacionAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      data-testid="modal-nuevo-servicio"
    >
      <div
        class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-200"
      >
        <!-- Botón Cerrar -->
        <button
          type="button"
          @click="cerrarModalCreacion"
          class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer"
          data-testid="btn-cerrar-modal"
        >
          <X class="w-5 h-5" />
        </button>

        <!-- Cabecera del Modal -->
        <div class="space-y-1 pr-8">
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
            <Scissors class="w-4 h-4 text-accent" />
            <span>Administración</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold tracking-wide">
            Nuevo Servicio
          </h2>
          <p class="text-xs text-muted-marketing">
            Completa los datos para dar de alta un nuevo servicio en el catálogo público de la barbería.
          </p>
        </div>

        <!-- Formulario -->
        <form @submit.prevent="guardarNuevoServicio" class="space-y-4 text-xs" data-testid="form-nuevo-servicio">
          <!-- Nombre -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Nombre del Servicio *</label>
            <input
              type="text"
              v-model="formServicio.nombre"
              required
              maxlength="100"
              placeholder="Ej: Corte Clásico + Barba Spá"
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-sm"
              data-testid="input-nombre-servicio"
            />
          </div>

          <!-- Duración y Precio -->
          <div class="grid grid-cols-2 gap-3">
            <!-- Duración -->
            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Duración (minutos) *</label>
              <input
                type="number"
                v-model.number="formServicio.duracionMinutos"
                required
                min="5"
                max="480"
                step="5"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                data-testid="input-duracion-servicio"
              />
              <!-- Presets rápidos -->
              <div class="flex items-center gap-1 pt-1">
                <button
                  type="button"
                  v-for="min in [15, 30, 45, 60]"
                  :key="min"
                  @click="formServicio.duracionMinutos = min"
                  class="px-2 py-0.5 rounded bg-bg-marketing border border-border-marketing/60 hover:border-accent text-[10px] font-mono text-muted-marketing hover:text-accent transition-colors cursor-pointer"
                >
                  {{ min }}m
                </button>
              </div>
            </div>

            <!-- Precio -->
            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Precio (S/) *</label>
              <div class="relative">
                <span class="absolute left-3.5 top-2 text-muted-marketing font-mono">S/</span>
                <input
                  type="number"
                  v-model.number="formServicio.precio"
                  required
                  min="1"
                  max="9999"
                  step="0.5"
                  placeholder="45.00"
                  class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-9 pr-3.5 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                  data-testid="input-precio-servicio"
                />
              </div>
            </div>
          </div>

          <!-- Descripción -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Descripción (Opcional)</label>
            <textarea
              v-model="formServicio.descripcion"
              rows="3"
              maxlength="500"
              placeholder="Detalla qué incluye el servicio, técnicas utilizadas o acabados especiales..."
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl p-3 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-xs resize-none"
              data-testid="input-descripcion-servicio"
            ></textarea>
          </div>

          <!-- Switch Activo -->
          <div class="flex items-center justify-between p-3.5 bg-bg-marketing/60 border border-border-marketing/60 rounded-xl">
            <div class="space-y-0.5">
              <span class="font-semibold text-ink-marketing block">Habilitar en Catálogo</span>
              <span class="text-[11px] text-muted-marketing block">Disponible de inmediato para reservas públicas</span>
            </div>
            <label class="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                v-model="formServicio.activo"
                class="sr-only peer"
                data-testid="checkbox-activo-servicio"
              />
              <div class="w-11 h-6 bg-border-marketing/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent"></div>
            </label>
          </div>

          <!-- Error de Formulario -->
          <div v-if="errorFormulario" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2" data-testid="error-formulario">
            <AlertCircle class="w-4 h-4 shrink-0 text-rose-400" />
            <span>{{ errorFormulario }}</span>
          </div>

          <!-- Botones de Acción -->
          <div class="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              @click="cerrarModalCreacion"
              class="bg-surface-marketing hover:bg-surface-marketing/80 text-muted-marketing hover:text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl font-semibold transition-colors cursor-pointer"
              data-testid="btn-cancelar-modal"
            >
              Cancelar
            </button>

            <button
              type="submit"
              :disabled="guardando"
              class="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2 rounded-xl transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer"
              data-testid="btn-guardar-servicio"
            >
              <Loader2 v-if="guardando" class="w-4 h-4 animate-spin" />
              <CheckCircle v-else class="w-4 h-4" />
              <span>{{ guardando ? 'Guardando...' : 'Crear Servicio' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de Edición de Servicio (F-30, T-058) -->
    <div
      v-if="modalEdicionAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      data-testid="modal-editar-servicio"
    >
      <div
        class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-200"
      >
        <!-- Botón Cerrar -->
        <button
          type="button"
          @click="cerrarModalEdicion"
          class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer"
          data-testid="btn-cerrar-modal-edicion"
        >
          <X class="w-5 h-5" />
        </button>

        <!-- Cabecera del Modal -->
        <div class="space-y-1 pr-8">
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
            <Edit2 class="w-4 h-4 text-accent" />
            <span>Administración</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold tracking-wide">
            Editar Servicio
          </h2>
          <p class="text-xs text-muted-marketing">
            Modifica los detalles del servicio. Las reservas históricas conservarán su precio y duración originales.
          </p>
        </div>

        <!-- Formulario -->
        <form @submit.prevent="guardarEdicionServicio" class="space-y-4 text-xs" data-testid="form-editar-servicio">
          <!-- Nombre -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Nombre del Servicio *</label>
            <input
              type="text"
              v-model="formEdicion.nombre"
              required
              maxlength="100"
              placeholder="Ej: Corte Clásico + Barba Spá"
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-sm"
              data-testid="input-editar-nombre"
            />
          </div>

          <!-- Duración y Precio -->
          <div class="grid grid-cols-2 gap-3">
            <!-- Duración -->
            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Duración (minutos) *</label>
              <input
                type="number"
                v-model.number="formEdicion.duracionMinutos"
                required
                min="5"
                max="480"
                step="5"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                data-testid="input-editar-duracion"
              />
              <!-- Presets rápidos -->
              <div class="flex items-center gap-1 pt-1">
                <button
                  type="button"
                  v-for="min in [15, 30, 45, 60]"
                  :key="min"
                  @click="formEdicion.duracionMinutos = min"
                  class="px-2 py-0.5 rounded bg-bg-marketing border border-border-marketing/60 hover:border-accent text-[10px] font-mono text-muted-marketing hover:text-accent transition-colors cursor-pointer"
                >
                  {{ min }}m
                </button>
              </div>
            </div>

            <!-- Precio -->
            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Precio (S/) *</label>
              <div class="relative">
                <span class="absolute left-3.5 top-2 text-muted-marketing font-mono">S/</span>
                <input
                  type="number"
                  v-model.number="formEdicion.precio"
                  required
                  min="1"
                  max="9999"
                  step="0.5"
                  placeholder="45.00"
                  class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-9 pr-3.5 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                  data-testid="input-editar-precio"
                />
              </div>
            </div>
          </div>

          <!-- Descripción -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Descripción (Opcional)</label>
            <textarea
              v-model="formEdicion.descripcion"
              rows="3"
              maxlength="500"
              placeholder="Detalla qué incluye el servicio, técnicas..."
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl p-3 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-xs resize-none"
              data-testid="input-editar-descripcion"
            ></textarea>
          </div>

          <!-- Switch Activo -->
          <div class="flex items-center justify-between p-3.5 bg-bg-marketing/60 border border-border-marketing/60 rounded-xl">
            <div class="space-y-0.5">
              <span class="font-semibold text-ink-marketing block">Habilitado en Catálogo</span>
              <span class="text-[11px] text-muted-marketing block">Disponible de inmediato para reservas públicas</span>
            </div>
            <label class="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                v-model="formEdicion.activo"
                class="sr-only peer"
                data-testid="checkbox-editar-activo"
              />
              <div class="w-11 h-6 bg-border-marketing/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent"></div>
            </label>
          </div>

          <!-- Error de Edición -->
          <div v-if="errorEdicion" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2" data-testid="error-edicion">
            <AlertCircle class="w-4 h-4 shrink-0 text-rose-400" />
            <span>{{ errorEdicion }}</span>
          </div>

          <!-- Botones de Acción -->
          <div class="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              @click="cerrarModalEdicion"
              class="bg-surface-marketing hover:bg-surface-marketing/80 text-muted-marketing hover:text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl font-semibold transition-colors cursor-pointer"
              data-testid="btn-cancelar-edicion"
            >
              Cancelar
            </button>

            <button
              type="submit"
              :disabled="guardandoEdicion"
              class="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2 rounded-xl transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer"
              data-testid="btn-guardar-edicion"
            >
              <Loader2 v-if="guardandoEdicion" class="w-4 h-4 animate-spin" />
              <CheckCircle v-else class="w-4 h-4" />
              <span>{{ guardandoEdicion ? 'Guardando...' : 'Guardar Cambios' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  Scissors,
  ShieldCheck,
  Plus,
  Clock,
  Coins,
  CheckCircle,
  CheckCircle2,
  XCircle,
  Search,
  AlertCircle,
  X,
  Loader2,
  RefreshCw,
  Edit2,
  Power,
  PowerOff,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';

export interface AdminServicio {
  id: string;
  nombre: string;
  descripcion: string | null;
  duracion_minutos: number;
  precio: string;
  activo: boolean;
  created_at?: string;
  updated_at?: string;
}

const servicios = ref<AdminServicio[]>([]);
const cargando = ref(true);
const errorCarga = ref(false);
const errorMensaje = ref('');

// Filtros y búsqueda
const busqueda = ref('');
const filtroEstado = ref<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('TODOS');

// Modal de Creación
const modalCreacionAbierto = ref(false);
const guardando = ref(false);
const errorFormulario = ref<string | null>(null);

const formServicio = ref({
  nombre: '',
  descripcion: '',
  duracionMinutos: 30,
  precio: 40,
  activo: true,
});

// Modal de Edición (T-058)
const modalEdicionAbierto = ref(false);
const guardandoEdicion = ref(false);
const errorEdicion = ref<string | null>(null);
const accionandoId = ref<string | null>(null);

const formEdicion = ref({
  id: '',
  nombre: '',
  descripcion: '',
  duracionMinutos: 30,
  precio: 40,
  activo: true,
});

// Toasts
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

// Carga de Datos
const cargarServicios = async () => {
  cargando.value = true;
  errorCarga.value = false;
  errorMensaje.value = '';

  try {
    const res = await fetch('/api/admin/servicios');
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al obtener los servicios del panel.');
    }

    servicios.value = Array.isArray(data) ? data : [];
  } catch (err: any) {
    errorCarga.value = true;
    errorMensaje.value = err?.message || 'Error de conexión con el servidor.';
  } finally {
    cargando.value = false;
  }
};

// Métricas Computadas
const totalActivos = computed(() => servicios.value.filter((s) => s.activo).length);
const totalInactivos = computed(() => servicios.value.filter((s) => !s.activo).length);
const precioPromedio = computed(() => {
  if (servicios.value.length === 0) return 0;
  const suma = servicios.value.reduce((acc, curr) => acc + Number(curr.precio || 0), 0);
  return suma / servicios.value.length;
});

// Filtrado de Servicios
const serviciosFiltrados = computed(() => {
  let list = servicios.value;

  if (filtroEstado.value === 'ACTIVOS') {
    list = list.filter((s) => s.activo);
  } else if (filtroEstado.value === 'INACTIVOS') {
    list = list.filter((s) => !s.activo);
  }

  if (busqueda.value.trim()) {
    const term = busqueda.value.toLowerCase().trim();
    list = list.filter(
      (s) =>
        s.nombre.toLowerCase().includes(term) ||
        (s.descripcion && s.descripcion.toLowerCase().includes(term)),
    );
  }

  return list;
});

// Handlers del Modal de Creación
const abrirModalCreacion = () => {
  formServicio.value = {
    nombre: '',
    descripcion: '',
    duracionMinutos: 30,
    precio: 40,
    activo: true,
  };
  errorFormulario.value = null;
  modalCreacionAbierto.value = true;
};

const cerrarModalCreacion = () => {
  modalCreacionAbierto.value = false;
  errorFormulario.value = null;
};

const guardarNuevoServicio = async () => {
  errorFormulario.value = null;

  if (!formServicio.value.nombre || formServicio.value.nombre.trim().length < 2) {
    errorFormulario.value = 'El nombre del servicio debe tener al menos 2 caracteres.';
    return;
  }

  if (!formServicio.value.duracionMinutos || formServicio.value.duracionMinutos < 5) {
    errorFormulario.value = 'La duración mínima debe ser de al menos 5 minutos.';
    return;
  }

  if (!formServicio.value.precio || formServicio.value.precio <= 0) {
    errorFormulario.value = 'El precio debe ser un monto mayor a 0.';
    return;
  }

  guardando.value = true;

  try {
    const payload = {
      nombre: formServicio.value.nombre.trim(),
      descripcion: formServicio.value.descripcion.trim() || null,
      duracionMinutos: formServicio.value.duracionMinutos,
      precio: formServicio.value.precio,
      activo: formServicio.value.activo,
    };

    const res = await fetch('/api/admin/servicios', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo registrar el nuevo servicio.');
    }

    cerrarModalCreacion();
    mostrarToast(`Servicio "${data.nombre}" creado con éxito.`, 'exito');
    await cargarServicios();
  } catch (err: any) {
    errorFormulario.value = err?.message || 'Ocurrió un error inesperado al guardar el servicio.';
  } finally {
    guardando.value = false;
  }
};

// Handlers de Edición y Desactivación (T-058)
const abrirModalEdicion = (servicio: AdminServicio) => {
  formEdicion.value = {
    id: servicio.id,
    nombre: servicio.nombre,
    descripcion: servicio.descripcion || '',
    duracionMinutos: servicio.duracion_minutos,
    precio: Number(servicio.precio),
    activo: servicio.activo,
  };
  errorEdicion.value = null;
  modalEdicionAbierto.value = true;
};

const cerrarModalEdicion = () => {
  modalEdicionAbierto.value = false;
  errorEdicion.value = null;
};

const guardarEdicionServicio = async () => {
  errorEdicion.value = null;

  if (!formEdicion.value.nombre || formEdicion.value.nombre.trim().length < 2) {
    errorEdicion.value = 'El nombre del servicio debe tener al menos 2 caracteres.';
    return;
  }

  if (!formEdicion.value.duracionMinutos || formEdicion.value.duracionMinutos < 5) {
    errorEdicion.value = 'La duración mínima debe ser de al menos 5 minutos.';
    return;
  }

  if (!formEdicion.value.precio || formEdicion.value.precio <= 0) {
    errorEdicion.value = 'El precio debe ser un monto mayor a 0.';
    return;
  }

  guardandoEdicion.value = true;

  try {
    const payload = {
      nombre: formEdicion.value.nombre.trim(),
      descripcion: formEdicion.value.descripcion.trim() || null,
      duracionMinutos: formEdicion.value.duracionMinutos,
      precio: formEdicion.value.precio,
      activo: formEdicion.value.activo,
    };

    const res = await fetch(`/api/admin/servicios/${formEdicion.value.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo actualizar el servicio.');
    }

    cerrarModalEdicion();
    mostrarToast(`Servicio "${data.nombre}" actualizado con éxito.`, 'exito');
    await cargarServicios();
  } catch (err: any) {
    errorEdicion.value = err?.message || 'Ocurrió un error al actualizar el servicio.';
  } finally {
    guardandoEdicion.value = false;
  }
};

const toggleEstadoServicio = async (servicio: AdminServicio) => {
  accionandoId.value = servicio.id;

  try {
    if (servicio.activo) {
      // Desactivar vía endpoint dedicado POST /api/admin/servicios/:id/desactivar
      const res = await fetch(`/api/admin/servicios/${servicio.id}/desactivar`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error?.message || 'No se pudo desactivar el servicio.');
      }

      mostrarToast(`Servicio "${servicio.nombre}" desactivado correctamente.`, 'exito');
    } else {
      // Reactivar vía PATCH /api/admin/servicios/:id { activo: true }
      const res = await fetch(`/api/admin/servicios/${servicio.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ activo: true }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error?.message || 'No se pudo reactivar el servicio.');
      }

      mostrarToast(`Servicio "${servicio.nombre}" reactivado correctamente.`, 'exito');
    }

    await cargarServicios();
  } catch (err: any) {
    mostrarToast(err?.message || 'Error al cambiar estado del servicio.', 'error');
  } finally {
    accionandoId.value = null;
  }
};

onMounted(() => {
  cargarServicios();
});
</script>
