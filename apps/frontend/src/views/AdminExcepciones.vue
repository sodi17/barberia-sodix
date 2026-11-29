<template>
  <AdminLayout>
    <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <!-- Encabezado de la Página y Botón de Acción -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div class="space-y-1">
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
            <CalendarOff class="w-4 h-4 text-accent" />
            <span>Administración de Calendario</span>
          </div>
          <h1
            class="font-display text-3xl sm:text-4xl text-ink-marketing font-bold tracking-tight"
            data-testid="titulo-admin-excepciones"
          >
            Feriados y Cierres Excepcionales
          </h1>
          <p class="text-sm text-muted-marketing">
            Gestiona feriados nacionales, días no laborables del local completo o permisos, vacaciones y jornadas especiales de peluqueros.
          </p>
        </div>

        <button
          type="button"
          @click="abrirModalCreacion"
          class="inline-flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-4 py-2.5 rounded-2xl transition-all shadow-md shadow-accent/20 hover:shadow-accent/40 active:scale-95 cursor-pointer text-sm"
          data-testid="btn-nueva-excepcion"
        >
          <Plus class="w-4 h-4" />
          <span>Nueva Excepción / Feriado</span>
        </button>
      </div>

      <!-- Toast de Notificaciones -->
      <transition
        enter-active-class="transform ease-out duration-300 transition"
        enter-from-class="translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-2"
        enter-to-class="translate-y-0 opacity-100 sm:translate-x-0"
        leave-active-class="transition ease-in duration-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="toastMensaje"
          class="fixed bottom-5 right-5 z-50 flex items-center gap-3 p-4 rounded-2xl shadow-2xl border text-sm max-w-md bg-surface-marketing"
          :class="toastTipo === 'exito' ? 'border-emerald-500/40 text-emerald-300' : 'border-rose-500/40 text-rose-300'"
          data-testid="toast-notificacion"
        >
          <CheckCircle2 v-if="toastTipo === 'exito'" class="w-5 h-5 text-emerald-400 shrink-0" />
          <XCircle v-else class="w-5 h-5 text-rose-400 shrink-0" />
          <p class="font-medium flex-1">{{ toastMensaje }}</p>
          <button @click="toastMensaje = null" class="p-1 hover:bg-white/5 rounded-lg text-muted-marketing hover:text-ink-marketing">
            <X class="w-4 h-4" />
          </button>
        </div>
      </transition>

      <!-- Métricas Resumen Especializadas (3 Ejes Semánticos Claros) -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="metricas-excepciones">
        <!-- 1. Feriados Globales del Local (Ámbar) -->
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <Building class="w-6 h-6" />
          </div>
          <div class="min-w-0">
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Feriados del Local</p>
            <div class="flex items-baseline gap-2">
              <p class="text-2xl font-bold font-display text-amber-400" data-testid="metrica-globales">{{ totalFeriadosGlobales }}</p>
              <span class="text-xs text-muted-marketing font-normal">feriados</span>
            </div>
            <p class="text-[11px] text-muted-marketing truncate">
              {{ diasFeriadosGlobales > 0 ? `${diasFeriadosGlobales} días de cierre general` : 'Local 100% operativo' }}
            </p>
          </div>
        </div>

        <!-- 2. Ausencias y Vacaciones de Peluqueros (Cierres Totales - Rosa) -->
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
            <Ban class="w-6 h-6" />
          </div>
          <div class="min-w-0">
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Ausencias / Vacaciones</p>
            <div class="flex items-baseline gap-2">
              <p class="text-2xl font-bold font-display text-rose-400" data-testid="metrica-cierres">{{ diasCierrePeluqueros }}</p>
              <span class="text-xs text-muted-marketing font-normal">días de cierre</span>
            </div>
            <p class="text-[11px] text-muted-marketing truncate">
              {{ peluquerosConCierre > 0 ? `En ${peluquerosConCierre} ${peluquerosConCierre === 1 ? 'peluquero' : 'peluqueros'} (sin atención)` : 'Sin ausencias registradas' }}
            </p>
          </div>
        </div>

        <!-- 3. Jornadas y Turnos Especiales (Púrpura) -->
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
            <Clock class="w-6 h-6" />
          </div>
          <div class="min-w-0">
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Jornadas Especiales</p>
            <div class="flex items-baseline gap-2">
              <p class="text-2xl font-bold font-display text-purple-400" data-testid="metrica-especiales">{{ diasHorarioEspecial }}</p>
              <span class="text-xs text-muted-marketing font-normal">días adaptados</span>
            </div>
            <p class="text-[11px] text-muted-marketing truncate">
              {{ peluquerosConHorarioEspecial > 0 ? `En ${peluquerosConHorarioEspecial} ${peluquerosConHorarioEspecial === 1 ? 'peluquero' : 'peluqueros'} (con atención)` : 'Sin jornadas especiales' }}
            </p>
          </div>
        </div>
      </div>

      <!-- Barra de Filtros y Búsqueda Enriquecida -->
      <div class="bg-surface-marketing/70 border border-border-marketing rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <!-- Buscador por Motivo o Peluquero -->
        <div class="relative w-full md:w-80">
          <Search class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-marketing" />
          <input
            type="text"
            v-model="busqueda"
            placeholder="Buscar por motivo o peluquero..."
            class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-10 pr-4 py-2 text-xs text-ink-marketing placeholder-muted-marketing/60 focus:outline-none focus:border-accent"
            data-testid="input-buscar-excepcion"
          />
        </div>

        <!-- Filtros por Alcance y por Tipo -->
        <div class="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <!-- Filtro por Alcance -->
          <div class="flex items-center gap-1.5">
            <span class="text-xs text-muted-marketing whitespace-nowrap font-medium">Alcance:</span>
            <select
              v-model="filtroAlcance"
              class="bg-bg-marketing border border-border-marketing/80 rounded-xl px-3 py-1.5 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer"
              data-testid="select-filtro-alcance"
            >
              <option value="TODOS">Todos los alcances</option>
              <option value="GLOBALES">Solo Globales (Local)</option>
              <option value="PELUQUEROS">Solo Peluqueros</option>
            </select>
          </div>

          <!-- Filtro por Tipo -->
          <div class="flex items-center gap-1.5">
            <span class="text-xs text-muted-marketing whitespace-nowrap font-medium">Tipo:</span>
            <select
              v-model="filtroTipo"
              class="bg-bg-marketing border border-border-marketing/80 rounded-xl px-3 py-1.5 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer"
              data-testid="select-filtro-tipo"
            >
              <option value="TODOS">Todos los tipos</option>
              <option value="CIERRE">Solo Cierres Totales / Vacaciones</option>
              <option value="HORARIO_ESPECIAL">Solo Horarios Especiales</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="py-16 text-center space-y-3" data-testid="cargando-excepciones">
        <Loader2 class="w-8 h-8 text-accent animate-spin mx-auto" />
        <p class="text-xs text-muted-marketing font-medium">Cargando excepciones de horario...</p>
      </div>

      <!-- Error de Carga -->
      <div v-else-if="errorCarga" class="bg-surface-marketing/40 border border-rose-500/30 rounded-3xl p-10 text-center space-y-4" data-testid="error-excepciones">
        <AlertCircle class="w-10 h-10 text-rose-400 mx-auto" />
        <div class="space-y-1">
          <p class="text-base font-bold text-ink-marketing">No se pudieron cargar las excepciones</p>
          <p class="text-xs text-muted-marketing">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarExcepciones"
          class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Reintentar</span>
        </button>
      </div>

      <!-- Sin Excepciones -->
      <div v-else-if="gruposExcepcionesFiltrados.length === 0" class="bg-surface-marketing/40 border border-border-marketing/60 rounded-3xl p-12 text-center space-y-3" data-testid="vacio-excepciones">
        <CalendarCheck class="w-10 h-10 text-muted-marketing mx-auto opacity-50" />
        <p class="text-base font-bold text-ink-marketing">No hay excepciones registradas</p>
        <p class="text-xs text-muted-marketing">
          {{ excepciones.length === 0 ? 'No se ha configurado ningún feriado o cierre especial.' : 'No hay registros que coincidan con los filtros aplicados.' }}
        </p>
        <button
          v-if="excepciones.length === 0"
          type="button"
          @click="abrirModalCreacion"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-accent bg-accent/10 border border-accent/30 px-3.5 py-1.5 rounded-xl hover:bg-accent/20 transition-colors cursor-pointer mt-2"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Crear Primer Feriado</span>
        </button>
      </div>

      <!-- Lista / Tabla de Excepciones Agrupadas -->
      <div v-else class="space-y-4" data-testid="lista-excepciones">
        <div
          v-for="grupo in gruposExcepcionesFiltrados"
          :key="grupo.id"
          class="bg-surface-marketing border border-border-marketing/80 hover:border-accent/40 rounded-2xl p-4 sm:p-5 transition-all shadow-sm"
          :data-testid="`excepcion-item-${grupo.id}`"
        >
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <!-- Info Principal -->
            <div class="flex items-start sm:items-center gap-4 min-w-0">
              <div
                class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border shadow-inner"
                :class="grupo.peluquero_id === null ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : (grupo.tipo === 'CIERRE' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-purple-500/10 border-purple-500/30 text-purple-400')"
              >
                <Building v-if="grupo.peluquero_id === null" class="w-5 h-5" />
                <Ban v-else-if="grupo.tipo === 'CIERRE'" class="w-5 h-5" />
                <Clock v-else class="w-5 h-5" />
              </div>

              <div class="space-y-1.5 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <!-- Badge Alcance -->
                  <span
                    class="text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider"
                    :class="grupo.peluquero_id === null ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-sky-500/10 border-sky-500/30 text-sky-400'"
                    :data-testid="`badge-alcance-${grupo.id}`"
                  >
                    {{ grupo.peluquero_id === null ? 'Local Completo' : (grupo.peluquero_nombre || 'Peluquero Específico') }}
                  </span>

                  <!-- Badge Tipo -->
                  <span
                    class="text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider"
                    :class="grupo.tipo === 'CIERRE' ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-purple-500/10 border-purple-500/30 text-purple-300'"
                  >
                    {{ grupo.tipo === 'CIERRE' ? 'Cierre Total' : 'Horario Especial' }}
                  </span>

                  <!-- Badge Rango / Duración -->
                  <span
                    v-if="grupo.cantidadDias > 1"
                    class="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-accent/10 border-accent/30 text-accent uppercase tracking-wider"
                  >
                    {{ grupo.cantidadDias }} días consecutivos
                  </span>
                </div>

                <!-- Motivo -->
                <p class="text-sm sm:text-base font-bold text-ink-marketing font-display truncate">
                  {{ grupo.motivo || (grupo.tipo === 'CIERRE' ? 'Cierre Programado' : 'Horario Especial') }}
                </p>

                <!-- Fechas y Horas -->
                <div class="flex flex-wrap items-center gap-3 text-xs text-muted-marketing">
                  <!-- Fecha Simple o Rango -->
                  <span class="inline-flex items-center gap-1.5 font-mono text-ink-marketing font-medium">
                    <Calendar class="w-3.5 h-3.5 text-accent" />
                    <template v-if="grupo.cantidadDias === 1">
                      {{ formatearFechaCorta(grupo.fechaInicio) }}
                    </template>
                    <template v-else>
                      {{ formatearFechaCorta(grupo.fechaInicio) }} &mdash; {{ formatearFechaCorta(grupo.fechaFin) }}
                    </template>
                  </span>

                  <!-- Horas en caso de Horario Especial -->
                  <span v-if="grupo.tipo === 'HORARIO_ESPECIAL' && grupo.hora_inicio && grupo.hora_fin" class="inline-flex items-center gap-1.5 font-mono text-purple-300">
                    <Clock class="w-3.5 h-3.5 text-purple-400" />
                    {{ grupo.hora_inicio.slice(0, 5) }} &mdash; {{ grupo.hora_fin.slice(0, 5) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Acciones -->
            <div class="flex items-center justify-end sm:justify-center gap-2 border-t sm:border-t-0 pt-3 sm:pt-0 border-border-marketing/40">
              <!-- Botón Desglose si tiene más de 1 día -->
              <button
                v-if="grupo.cantidadDias > 1"
                type="button"
                @click="toggleDesglose(grupo.id)"
                class="inline-flex items-center gap-1 text-muted-marketing hover:text-ink-marketing text-xs font-semibold px-2.5 py-1.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span>{{ desglosesAbiertos[grupo.id] ? 'Ocultar desglose' : 'Ver desglose' }}</span>
                <ChevronUp v-if="desglosesAbiertos[grupo.id]" class="w-3.5 h-3.5" />
                <ChevronDown v-else class="w-3.5 h-3.5" />
              </button>

              <!-- Botón Eliminar Grupo / Rango -->
              <button
                type="button"
                @click="eliminarGrupoExcepcion(grupo)"
                :disabled="esGrupoEliminandose(grupo)"
                class="inline-flex items-center gap-1.5 text-rose-400 hover:text-rose-300 text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                :data-testid="`btn-eliminar-excepcion-${grupo.id}`"
              >
                <Loader2 v-if="esGrupoEliminandose(grupo)" class="w-3.5 h-3.5 animate-spin" />
                <Trash2 v-else class="w-3.5 h-3.5" />
                <span>{{ grupo.cantidadDias > 1 ? `Eliminar Rango (${grupo.cantidadDias}d)` : 'Eliminar' }}</span>
              </button>
            </div>
          </div>

          <!-- Acordeón de Desglose de Días Individuales -->
          <div
            v-if="grupo.cantidadDias > 1 && desglosesAbiertos[grupo.id]"
            class="mt-4 pt-3 border-t border-border-marketing/40 space-y-2 animate-in fade-in duration-200"
          >
            <p class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider">Días individuales incluidos:</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              <div
                v-for="dia in grupo.fechas"
                :key="dia.id"
                class="bg-bg-marketing/70 border border-border-marketing/60 rounded-xl px-3 py-2 flex items-center justify-between text-xs"
              >
                <span class="font-mono text-ink-marketing flex items-center gap-1.5">
                  <Calendar class="w-3 h-3 text-accent" />
                  {{ dia.fecha }}
                </span>

                <button
                  type="button"
                  @click="eliminarDiaIndividual(dia.id, grupo)"
                  :disabled="eliminandoIds.has(dia.id)"
                  class="text-rose-400 hover:text-rose-300 p-1 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  title="Eliminar solo este día"
                >
                  <Loader2 v-if="eliminandoIds.has(dia.id)" class="w-3 h-3 animate-spin" />
                  <Trash2 v-else class="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal de Creación de Excepción (T-062, F-33) -->
    <div
      v-if="modalCreacionAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      data-testid="modal-nueva-excepcion"
    >
      <div
        class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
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
            <CalendarOff class="w-4 h-4 text-accent" />
            <span>Configuración de Calendario</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold tracking-wide">
            Nueva Excepción / Feriado
          </h2>
          <p class="text-xs text-muted-marketing">
            Define cierres totales o jornadas especiales que anulan temporalmente los horarios laborales habituales.
          </p>
        </div>

        <!-- Formulario -->
        <form @submit.prevent="guardarExcepcion" class="space-y-4 text-xs" data-testid="form-nueva-excepcion">
          <!-- Alcance: Local Completo vs Peluquero -->
          <div class="space-y-2">
            <label class="font-semibold text-muted-marketing block">Alcance de la Excepción *</label>
            <div class="grid grid-cols-2 gap-3">
              <label
                class="flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all"
                :class="formExcepcion.alcance === 'GLOBAL' ? 'bg-accent/10 border-accent text-ink-marketing font-bold' : 'bg-bg-marketing border-border-marketing/80 text-muted-marketing'"
              >
                <input
                  type="radio"
                  value="GLOBAL"
                  v-model="formExcepcion.alcance"
                  class="sr-only"
                  data-testid="radio-alcance-global"
                />
                <Building class="w-4 h-4 text-accent" />
                <span>Todo el Local</span>
              </label>

              <label
                class="flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-all"
                :class="formExcepcion.alcance === 'PELUQUERO' ? 'bg-accent/10 border-accent text-ink-marketing font-bold' : 'bg-bg-marketing border-border-marketing/80 text-muted-marketing'"
              >
                <input
                  type="radio"
                  value="PELUQUERO"
                  v-model="formExcepcion.alcance"
                  class="sr-only"
                  data-testid="radio-alcance-peluquero"
                />
                <UserX class="w-4 h-4 text-accent" />
                <span>Peluquero Específico</span>
              </label>
            </div>
          </div>

          <!-- Selector de Peluquero si el alcance es específico -->
          <div v-if="formExcepcion.alcance === 'PELUQUERO'" class="space-y-1.5 animate-in fade-in duration-150">
            <label class="font-semibold text-muted-marketing block">Seleccionar Peluquero *</label>
            <select
              v-model="formExcepcion.peluqueroId"
              required
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing text-xs focus:outline-none focus:border-accent cursor-pointer"
              data-testid="select-peluquero-excepcion"
            >
              <option value="" disabled>Seleccione un peluquero...</option>
              <option v-for="p in peluquerosDisponibles" :key="p.id" :value="p.id">
                {{ p.nombre }} ({{ p.especialidad || 'Peluquero' }})
              </option>
            </select>
          </div>

          <!-- Tipo de Excepción: CIERRE vs HORARIO_ESPECIAL -->
          <div class="space-y-2">
            <label class="font-semibold text-muted-marketing block">Tipo de Excepción *</label>
            <div class="grid grid-cols-2 gap-3">
              <label
                class="flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all"
                :class="formExcepcion.tipo === 'CIERRE' ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 font-bold' : 'bg-bg-marketing border-border-marketing/80 text-muted-marketing'"
              >
                <input
                  type="radio"
                  value="CIERRE"
                  v-model="formExcepcion.tipo"
                  class="sr-only"
                  data-testid="radio-tipo-cierre"
                />
                <Ban class="w-4 h-4 text-rose-400" />
                <span>Cierre Total</span>
              </label>

              <label
                class="flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all"
                :class="formExcepcion.tipo === 'HORARIO_ESPECIAL' ? 'bg-purple-500/10 border-purple-500/40 text-purple-300 font-bold' : 'bg-bg-marketing border-border-marketing/80 text-muted-marketing'"
              >
                <input
                  type="radio"
                  value="HORARIO_ESPECIAL"
                  v-model="formExcepcion.tipo"
                  class="sr-only"
                  data-testid="radio-tipo-especial"
                />
                <Clock class="w-4 h-4 text-purple-400" />
                <span>Horario Especial</span>
              </label>
            </div>
          </div>

          <!-- Rango de Fechas -->
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <label class="font-semibold text-muted-marketing block">Fecha de Inicio *</label>
              <label class="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-muted-marketing">
                <input
                  type="checkbox"
                  v-model="formExcepcion.esRango"
                  class="rounded bg-bg-marketing border-border-marketing"
                  data-testid="checkbox-rango-fechas"
                />
                <span>¿Rango de varios días?</span>
              </label>
            </div>

            <div class="grid" :class="formExcepcion.esRango ? 'grid-cols-2 gap-3' : 'grid-cols-1'">
              <input
                type="date"
                v-model="formExcepcion.fecha"
                required
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing text-xs focus:outline-none focus:border-accent font-mono"
                data-testid="input-fecha-excepcion"
              />

              <div v-if="formExcepcion.esRango" class="space-y-1">
                <input
                  type="date"
                  v-model="formExcepcion.fechaFin"
                  :min="formExcepcion.fecha"
                  required
                  placeholder="Fecha Fin"
                  class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing text-xs focus:outline-none focus:border-accent font-mono"
                  data-testid="input-fecha-fin-excepcion"
                />
              </div>
            </div>
          </div>

          <!-- Horas si es HORARIO_ESPECIAL -->
          <div v-if="formExcepcion.tipo === 'HORARIO_ESPECIAL'" class="grid grid-cols-2 gap-3 animate-in fade-in duration-150">
            <div class="space-y-1">
              <label class="font-semibold text-muted-marketing block">Hora Inicio *</label>
              <input
                type="time"
                v-model="formExcepcion.horaInicio"
                required
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing text-xs font-mono focus:outline-none focus:border-accent"
                data-testid="input-hora-inicio-excepcion"
              />
            </div>

            <div class="space-y-1">
              <label class="font-semibold text-muted-marketing block">Hora Fin *</label>
              <input
                type="time"
                v-model="formExcepcion.horaFin"
                required
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing text-xs font-mono focus:outline-none focus:border-accent"
                data-testid="input-hora-fin-excepcion"
              />
            </div>
          </div>

          <!-- Motivo -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Motivo o Descripción (Opcional)</label>
            <input
              type="text"
              v-model="formExcepcion.motivo"
              maxlength="255"
              placeholder="Ej: Navidad, Feriado Nacional, Vacaciones..."
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing text-xs focus:outline-none focus:border-accent"
              data-testid="input-motivo-excepcion"
            />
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
              class="px-4 py-2 rounded-xl text-muted-marketing hover:text-ink-marketing border border-border-marketing hover:bg-white/5 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="guardando"
              class="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2 rounded-xl transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer"
              data-testid="btn-guardar-excepcion"
            >
              <Loader2 v-if="guardando" class="w-4 h-4 animate-spin" />
              <CheckCircle v-else class="w-4 h-4" />
              <span>{{ guardando ? 'Guardando...' : 'Crear Excepción' }}</span>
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
  CalendarOff,
  Calendar,
  CalendarCheck,
  Building,
  UserX,
  Search,
  Plus,
  Clock,
  Ban,
  CheckCircle,
  CheckCircle2,
  XCircle,
  X,
  Loader2,
  RefreshCw,
  AlertCircle,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';

export interface ExcepcionHorarioItem {
  id: string;
  peluquero_id: string | null;
  fecha: string;
  tipo: 'CIERRE' | 'HORARIO_ESPECIAL';
  hora_inicio: string | null;
  hora_fin: string | null;
  motivo: string | null;
  peluquero_nombre?: string | null;
  peluquero_email?: string | null;
}

export interface FechaItem {
  id: string;
  fecha: string;
}

export interface GrupoExcepcion {
  id: string;
  ids: string[];
  peluquero_id: string | null;
  peluquero_nombre: string | null;
  peluquero_email: string | null;
  tipo: 'CIERRE' | 'HORARIO_ESPECIAL';
  hora_inicio: string | null;
  hora_fin: string | null;
  motivo: string | null;
  fechaInicio: string;
  fechaFin: string;
  cantidadDias: number;
  fechas: FechaItem[];
}

export interface PeluqueroOpcion {
  id: string;
  nombre: string;
  especialidad: string | null;
}

const excepciones = ref<ExcepcionHorarioItem[]>([]);
const peluquerosDisponibles = ref<PeluqueroOpcion[]>([]);
const cargando = ref(true);
const errorCarga = ref(false);
const errorMensaje = ref('');

const busqueda = ref('');
const filtroAlcance = ref<'TODOS' | 'GLOBALES' | 'PELUQUEROS'>('TODOS');
const filtroTipo = ref<'TODOS' | 'CIERRE' | 'HORARIO_ESPECIAL'>('TODOS');
const eliminandoIds = ref<Set<string>>(new Set());
const desglosesAbiertos = ref<Record<string, boolean>>({});

// Modal de Creación
const modalCreacionAbierto = ref(false);
const guardando = ref(false);
const errorFormulario = ref<string | null>(null);

const formExcepcion = ref({
  alcance: 'GLOBAL' as 'GLOBAL' | 'PELUQUERO',
  peluqueroId: '',
  tipo: 'CIERRE' as 'CIERRE' | 'HORARIO_ESPECIAL',
  fecha: new Date().toISOString().slice(0, 10),
  esRango: false,
  fechaFin: '',
  horaInicio: '09:00',
  horaFin: '18:00',
  motivo: '',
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

// Formato de Fecha
const formatearFechaCorta = (fechaStr: string) => {
  if (!fechaStr) return '';
  const dateOnly = fechaStr.slice(0, 10);
  return dateOnly;
};

// Carga de Excepciones y Peluqueros
const cargarExcepciones = async () => {
  cargando.value = true;
  errorCarga.value = false;
  errorMensaje.value = '';

  try {
    const [resExc, resPel] = await Promise.all([
      fetch('/api/admin/excepciones'),
      fetch('/api/admin/empleados'),
    ]);

    const dataExc = await resExc.json().catch(() => null);
    const dataPel = await resPel.json().catch(() => null);

    if (!resExc.ok) {
      throw new Error(dataExc?.error?.message || 'Error al obtener excepciones.');
    }

    excepciones.value = Array.isArray(dataExc) ? dataExc : [];
    if (resPel.ok && Array.isArray(dataPel)) {
      peluquerosDisponibles.value = dataPel.filter((p: any) => p.activo);
    }
  } catch (err: any) {
    errorCarga.value = true;
    errorMensaje.value = err?.message || 'Error al conectar con el servidor.';
  } finally {
    cargando.value = false;
  }
};

// Agrupación Inteligente de Excepciones por Fechas Consecutivas
const gruposExcepciones = computed<GrupoExcepcion[]>(() => {
  if (excepciones.value.length === 0) return [];

  // Clonar y ordenar por peluquero, tipo, horas, motivo y fecha ascendente
  const items = [...excepciones.value].sort((a, b) => {
    const pelA = a.peluquero_id || '';
    const pelB = b.peluquero_id || '';
    if (pelA !== pelB) return pelA.localeCompare(pelB);

    if (a.tipo !== b.tipo) return a.tipo.localeCompare(b.tipo);

    const horaA = `${a.hora_inicio || ''}-${a.hora_fin || ''}`;
    const horaB = `${b.hora_inicio || ''}-${b.hora_fin || ''}`;
    if (horaA !== horaB) return horaA.localeCompare(horaB);

    const motivoA = (a.motivo || '').trim();
    const motivoB = (b.motivo || '').trim();
    if (motivoA !== motivoB) return motivoA.localeCompare(motivoB);

    return a.fecha.slice(0, 10).localeCompare(b.fecha.slice(0, 10));
  });

  const grupos: GrupoExcepcion[] = [];

  for (const item of items) {
    const itemFecha = item.fecha.slice(0, 10);
    const ultimoGrupo = grupos[grupos.length - 1];

    if (ultimoGrupo) {
      const mismoPeluquero = ultimoGrupo.peluquero_id === item.peluquero_id;
      const mismoTipo = ultimoGrupo.tipo === item.tipo;
      const mismasHoras =
        ultimoGrupo.hora_inicio === item.hora_inicio && ultimoGrupo.hora_fin === item.hora_fin;
      const mismoMotivo = (ultimoGrupo.motivo || '').trim() === (item.motivo || '').trim();

      // Verificar si la fecha es consecutiva con el último día del grupo
      const ultimaFechaStr = ultimoGrupo.fechaFin.slice(0, 10);
      const dUltima = new Date(ultimaFechaStr + 'T00:00:00Z');
      const dActual = new Date(itemFecha + 'T00:00:00Z');
      const diffDias = Math.round((dActual.getTime() - dUltima.getTime()) / (1000 * 60 * 60 * 24));

      if (mismoPeluquero && mismoTipo && mismasHoras && mismoMotivo && diffDias <= 1) {
        // Mismo rango o día consecutivo
        if (diffDias === 1 || ultimaFechaStr !== itemFecha) {
          ultimoGrupo.fechaFin = itemFecha;
        }
        ultimoGrupo.ids.push(item.id);
        ultimoGrupo.fechas.push({ id: item.id, fecha: itemFecha });
        ultimoGrupo.cantidadDias = ultimoGrupo.fechas.length;
        continue;
      }
    }

    // Nuevo Grupo
    grupos.push({
      id: item.id,
      ids: [item.id],
      peluquero_id: item.peluquero_id,
      peluquero_nombre: item.peluquero_nombre || null,
      peluquero_email: item.peluquero_email || null,
      tipo: item.tipo,
      hora_inicio: item.hora_inicio,
      hora_fin: item.hora_fin,
      motivo: item.motivo,
      fechaInicio: itemFecha,
      fechaFin: itemFecha,
      cantidadDias: 1,
      fechas: [{ id: item.id, fecha: itemFecha }],
    });
  }

  // Ordenar los grupos por fecha de inicio descendente (más recientes/futuros primero)
  return grupos.sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio));
});

// Métricas Especializadas Claras
const totalFeriadosGlobales = computed(
  () => gruposExcepciones.value.filter((g) => g.peluquero_id === null).length,
);

const diasFeriadosGlobales = computed(
  () => excepciones.value.filter((e) => e.peluquero_id === null).length,
);

const diasCierrePeluqueros = computed(
  () => excepciones.value.filter((e) => e.peluquero_id !== null && e.tipo === 'CIERRE').length,
);

const peluquerosConCierre = computed(() => {
  const ids = excepciones.value
    .filter((e) => e.peluquero_id !== null && e.tipo === 'CIERRE')
    .map((e) => e.peluquero_id);
  return new Set(ids).size;
});

const diasHorarioEspecial = computed(
  () => excepciones.value.filter((e) => e.tipo === 'HORARIO_ESPECIAL').length,
);

const peluquerosConHorarioEspecial = computed(() => {
  const ids = excepciones.value
    .filter((e) => e.tipo === 'HORARIO_ESPECIAL' && e.peluquero_id !== null)
    .map((e) => e.peluquero_id);
  return new Set(ids).size;
});

// Filtrado sobre los Grupos
const gruposExcepcionesFiltrados = computed(() => {
  let list = gruposExcepciones.value;

  // Filtro por Alcance
  if (filtroAlcance.value === 'GLOBALES') {
    list = list.filter((g) => g.peluquero_id === null);
  } else if (filtroAlcance.value === 'PELUQUEROS') {
    list = list.filter((g) => g.peluquero_id !== null);
  }

  // Filtro por Tipo
  if (filtroTipo.value === 'CIERRE') {
    list = list.filter((g) => g.tipo === 'CIERRE');
  } else if (filtroTipo.value === 'HORARIO_ESPECIAL') {
    list = list.filter((g) => g.tipo === 'HORARIO_ESPECIAL');
  }

  // Buscador
  if (busqueda.value.trim()) {
    const term = busqueda.value.toLowerCase().trim();
    list = list.filter(
      (g) =>
        (g.motivo && g.motivo.toLowerCase().includes(term)) ||
        (g.peluquero_nombre && g.peluquero_nombre.toLowerCase().includes(term)),
    );
  }

  return list;
});

const toggleDesglose = (grupoId: string) => {
  desglosesAbiertos.value[grupoId] = !desglosesAbiertos.value[grupoId];
};

const esGrupoEliminandose = (grupo: GrupoExcepcion) => {
  return grupo.ids.some((id) => eliminandoIds.value.has(id));
};

// Handlers del Modal
const abrirModalCreacion = () => {
  formExcepcion.value = {
    alcance: 'GLOBAL',
    peluqueroId: '',
    tipo: 'CIERRE',
    fecha: new Date().toISOString().slice(0, 10),
    esRango: false,
    fechaFin: '',
    horaInicio: '09:00',
    horaFin: '18:00',
    motivo: '',
  };
  errorFormulario.value = null;
  modalCreacionAbierto.value = true;
};

const cerrarModalCreacion = () => {
  modalCreacionAbierto.value = false;
  errorFormulario.value = null;
};

const guardarExcepcion = async () => {
  errorFormulario.value = null;

  if (formExcepcion.value.alcance === 'PELUQUERO' && !formExcepcion.value.peluqueroId) {
    errorFormulario.value = 'Debe seleccionar un peluquero.';
    return;
  }

  if (formExcepcion.value.esRango && formExcepcion.value.fechaFin && formExcepcion.value.fechaFin < formExcepcion.value.fecha) {
    errorFormulario.value = 'La fecha de fin debe ser posterior o igual a la fecha de inicio.';
    return;
  }

  if (formExcepcion.value.tipo === 'HORARIO_ESPECIAL') {
    if (!formExcepcion.value.horaInicio || !formExcepcion.value.horaFin) {
      errorFormulario.value = 'Para horario especial debe indicar hora de inicio y fin.';
      return;
    }
    if (formExcepcion.value.horaFin <= formExcepcion.value.horaInicio) {
      errorFormulario.value = 'La hora de fin debe ser posterior a la hora de inicio.';
      return;
    }
  }

  guardando.value = true;

  try {
    const payload: any = {
      peluqueroId: formExcepcion.value.alcance === 'PELUQUERO' ? formExcepcion.value.peluqueroId : null,
      fecha: formExcepcion.value.fecha,
      tipo: formExcepcion.value.tipo,
      motivo: formExcepcion.value.motivo.trim() || undefined,
    };

    if (formExcepcion.value.esRango && formExcepcion.value.fechaFin) {
      payload.fechaFin = formExcepcion.value.fechaFin;
    }

    if (formExcepcion.value.tipo === 'HORARIO_ESPECIAL') {
      payload.horaInicio = formExcepcion.value.horaInicio;
      payload.horaFin = formExcepcion.value.horaFin;
    }

    const res = await fetch('/api/admin/excepciones', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo crear la excepción.');
    }

    cerrarModalCreacion();
    mostrarToast('Excepción de horario creada con éxito.', 'exito');
    await cargarExcepciones();
  } catch (err: any) {
    errorFormulario.value = err?.message || 'Ocurrió un error inesperado al guardar la excepción.';
  } finally {
    guardando.value = false;
  }
};

// Eliminación de Grupo Completo (o Rango de Días)
const eliminarGrupoExcepcion = async (grupo: GrupoExcepcion) => {
  const confirmMsg =
    grupo.cantidadDias > 1
      ? `¿Está seguro de eliminar este periodo de ${grupo.cantidadDias} días (${grupo.fechaInicio} al ${grupo.fechaFin})?`
      : '¿Está seguro de eliminar esta excepción?';

  if (!confirm(confirmMsg)) return;

  grupo.ids.forEach((id) => eliminandoIds.value.add(id));

  try {
    const deletePromises = grupo.ids.map((id) =>
      fetch(`/api/admin/excepciones/${id}`, { method: 'DELETE' }),
    );

    const responses = await Promise.all(deletePromises);
    const someFailed = responses.some((r) => !r.ok);

    if (someFailed) {
      throw new Error('Hubo un error al eliminar algunos días del periodo.');
    }

    mostrarToast(
      grupo.cantidadDias > 1 ? 'Periodo de excepción eliminado con éxito.' : 'Excepción eliminada correctamente.',
      'exito',
    );
    await cargarExcepciones();
  } catch (err: any) {
    mostrarToast(err?.message || 'Error al eliminar.', 'error');
  } finally {
    grupo.ids.forEach((id) => eliminandoIds.value.delete(id));
  }
};

// Eliminación de Día Individual dentro del Desglose
const eliminarDiaIndividual = async (id: string, grupo: GrupoExcepcion) => {
  if (!confirm('¿Desea eliminar solo este día del periodo?')) return;

  eliminandoIds.value.add(id);

  try {
    const res = await fetch(`/api/admin/excepciones/${id}`, {
      method: 'DELETE',
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error?.message || 'No se pudo eliminar el día.');
    }

    mostrarToast('Día eliminado del periodo.', 'exito');
    await cargarExcepciones();
  } catch (err: any) {
    mostrarToast(err?.message || 'Error al eliminar el día.', 'error');
  } finally {
    eliminandoIds.value.delete(id);
  }
};

onMounted(() => {
  cargarExcepciones();
});
</script>
