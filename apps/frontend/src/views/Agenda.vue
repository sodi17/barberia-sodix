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

      <!-- Encabezado de la Agenda -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider mb-1">
            <Calendar class="w-4 h-4 text-accent" />
            <span>Panel del Barbero</span>
          </div>
          <h1 class="font-display text-3xl sm:text-4xl text-ink-marketing tracking-wider uppercase font-bold" data-testid="titulo-agenda">
            Mi Agenda
          </h1>
          <p v-if="agendaData?.peluquero" class="text-sm text-muted-marketing mt-1" data-testid="peluquero-nombre-agenda">
            Bienvenido, <span class="text-ink-marketing font-semibold">{{ agendaData.peluquero.nombre }}</span>
            <span v-if="agendaData.peluquero.especialidad" class="text-accent/90"> ({{ agendaData.peluquero.especialidad }})</span>
          </p>
        </div>

        <!-- Selector de Modo de Vista (Día / Semana / Mes) y Bloquear Horario -->
        <div class="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          <!-- Pestañas de Vista -->
          <div class="flex items-center bg-surface-marketing/90 border border-border-marketing/80 p-1 rounded-2xl shadow-sm">
            <button
              type="button"
              @click="cambiarVista('dia')"
              class="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              :class="vistaActiva === 'dia' ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20' : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
              data-testid="tab-vista-dia"
            >
              <Clock class="w-3.5 h-3.5" />
              <span>Día</span>
            </button>
            <button
              type="button"
              @click="cambiarVista('semana')"
              class="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              :class="vistaActiva === 'semana' ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20' : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
              data-testid="tab-vista-semana"
            >
              <CalendarDays class="w-3.5 h-3.5" />
              <span>Semana</span>
            </button>
            <button
              type="button"
              @click="cambiarVista('mes')"
              class="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              :class="vistaActiva === 'mes' ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20' : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
              data-testid="tab-vista-mes"
            >
              <CalendarRange class="w-3.5 h-3.5" />
              <span>Mes</span>
            </button>
          </div>

          <!-- Botón Bloquear Horario (T-055 / F-23) -->
          <button
            type="button"
            @click="abrirModalBloqueo"
            class="min-h-[44px] inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 text-accent border border-accent/40 hover:border-accent font-semibold px-4 py-2 rounded-2xl text-xs transition-all shadow-sm cursor-pointer"
            data-testid="btn-abrir-bloqueo"
          >
            <CalendarOff class="w-4 h-4 text-accent" />
            <span>Bloquear Horario</span>
          </button>

          <!-- Botón Notificaciones In-App con Badge (T-077) -->
          <div class="relative" ref="panelNotifRef">
            <button
              type="button"
              @click="togglePanelNotificaciones"
              class="min-h-[44px] relative inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing hover:border-accent/50 font-semibold px-3.5 py-2 rounded-2xl text-xs transition-all shadow-sm cursor-pointer"
              data-testid="btn-notificaciones"
              :aria-expanded="panelNotificacionesAbierto"
              title="Notificaciones de nuevas reservas"
            >
              <Bell class="w-4 h-4 text-accent" />
              <span class="hidden sm:inline">Novedades</span>
              <!-- Badge numérico de no vistas -->
              <span
                v-if="conteoNoVistas > 0"
                class="ml-0.5 bg-accent text-bg-marketing font-extrabold text-[10px] w-5 h-5 rounded-full flex items-center justify-center shadow-sm animate-pulse"
                data-testid="badge-notificaciones-conteo"
              >
                {{ conteoNoVistas > 9 ? '9+' : conteoNoVistas }}
              </span>
            </button>

            <!-- Panel Desplegable / Popover de Notificaciones -->
            <div
              v-if="panelNotificacionesAbierto"
              class="absolute right-0 mt-2 w-80 sm:w-96 bg-surface-marketing/95 backdrop-blur-md border border-border-marketing/80 rounded-2xl shadow-2xl p-4 z-50 text-xs animate-in fade-in slide-in-from-top-2 duration-150"
              data-testid="panel-notificaciones"
            >
              <div class="flex items-center justify-between pb-3 mb-3 border-b border-border-marketing/60">
                <div class="flex items-center gap-2">
                  <Bell class="w-4 h-4 text-accent" />
                  <span class="font-bold text-sm text-ink-marketing">Reservas Recientes</span>
                  <span class="text-[10px] text-muted-marketing font-medium">(últimas 48h)</span>
                </div>
                <button
                  v-if="conteoNoVistas > 0"
                  type="button"
                  @click="marcarTodasComoVistas"
                  class="text-[11px] text-accent hover:underline font-semibold cursor-pointer"
                  data-testid="btn-marcar-vistas"
                >
                  Marcar todo como visto
                </button>
              </div>

              <!-- Estado cargando -->
              <div v-if="cargandoNotificaciones" class="py-6 text-center text-muted-marketing flex flex-col items-center gap-2">
                <Loader2 class="w-5 h-5 text-accent animate-spin" />
                <span>Cargando notificaciones...</span>
              </div>

              <!-- Lista vacía -->
              <div v-else-if="notificaciones.length === 0" class="py-6 text-center text-muted-marketing">
                <p class="font-medium text-ink-marketing">No hay reservas recientes</p>
                <p class="text-[11px] text-muted-marketing/80 mt-1">Aquí verás las citas confirmadas en las últimas 48 horas.</p>
              </div>

              <!-- Lista de Notificaciones -->
              <div v-else class="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                <div
                  v-for="notif in notificaciones"
                  :key="notif.id"
                  class="p-2.5 rounded-xl border transition-all"
                  :class="!vistasIds.has(notif.reservaId) ? 'bg-accent/10 border-accent/40' : 'bg-bg-marketing/60 border-border-marketing/40 opacity-80'"
                  data-testid="item-notificacion"
                >
                  <div class="flex items-start justify-between gap-2 mb-1">
                    <span class="font-bold text-ink-marketing text-xs line-clamp-1" data-testid="notif-cliente-nombre">
                      {{ notif.clienteNombre }}
                    </span>
                    <span
                      v-if="!vistasIds.has(notif.reservaId)"
                      class="shrink-0 bg-accent text-bg-marketing text-[9px] font-extrabold px-1.5 py-0.5 rounded-md uppercase tracking-wider"
                      data-testid="badge-item-nueva"
                    >
                      NUEVA
                    </span>
                  </div>

                  <p class="text-accent font-medium text-[11px] mb-1">
                    {{ notif.servicioNombre }}
                    <span class="text-muted-marketing font-normal">({{ notif.servicioDuracionMinutos }} min)</span>
                  </p>

                  <div class="flex items-center justify-between text-[11px] text-muted-marketing pt-1 border-t border-border-marketing/30">
                    <span data-testid="notif-fecha-hora">{{ formatearFechaHoraCita(notif.fechaHoraInicio) }}</span>
                    <button
                      type="button"
                      @click="irACitaEnAgenda(notif.fechaHoraInicio)"
                      class="text-accent hover:underline font-semibold cursor-pointer"
                      data-testid="btn-ver-en-agenda"
                    >
                      Ver en agenda &rarr;
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Barra de Navegación de Fecha / Período -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 bg-surface-marketing/40 border border-border-marketing/60 p-3.5 rounded-2xl">
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="irPeriodoAnterior"
            class="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer border border-border-marketing/40"
            :title="`Ver ${vistaActiva} anterior`"
            data-testid="btn-dia-anterior"
          >
            <ChevronLeft class="w-5 h-5" />
          </button>

          <button
            type="button"
            @click="irAHoy"
            class="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border border-border-marketing/40"
            :class="esPeriodoActual ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20' : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
            data-testid="btn-dia-hoy"
          >
            {{ vistaActiva === 'dia' ? 'Hoy' : vistaActiva === 'semana' ? 'Esta Semana' : 'Este Mes' }}
          </button>

          <button
            type="button"
            @click="irPeriodoSiguiente"
            class="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer border border-border-marketing/40"
            :title="`Ver ${vistaActiva} siguiente`"
            data-testid="btn-dia-siguiente"
          >
            <ChevronRight class="w-5 h-5" />
          </button>

          <div class="relative pl-2 border-l border-border-marketing/60">
            <input
              type="date"
              v-model="fechaSeleccionada"
              @change="onFechaCambiada"
              class="bg-bg-marketing border border-border-marketing/80 rounded-xl px-2.5 py-1.5 text-xs text-ink-marketing font-mono focus:outline-none focus:border-accent cursor-pointer"
              data-testid="input-fecha-agenda"
            />
          </div>
        </div>

        <!-- Título Legible del Período -->
        <div class="flex items-center gap-2">
          <h2 class="text-base sm:text-lg font-bold text-accent capitalize flex items-center gap-2" data-testid="fecha-legible-agenda">
            <Clock v-if="vistaActiva === 'dia'" class="w-4 h-4 text-accent" />
            <CalendarDays v-else-if="vistaActiva === 'semana'" class="w-4 h-4 text-accent" />
            <CalendarRange v-else class="w-4 h-4 text-accent" />
            <span>{{ periodoLegible }}</span>
          </h2>
          <span v-if="esPeriodoActual" class="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-accent/15 text-accent border border-accent/30 px-2.5 py-0.5 rounded-full">
            <span class="w-1.5 h-1.5 rounded-full bg-accent animate-pulse"></span>
            <span>Actual</span>
          </span>
        </div>
      </div>

      <!-- Modal Bloquear Horario (T-055 / F-23) -->
      <div
        v-if="modalBloqueoAbierto"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        data-testid="modal-bloqueo"
      >
        <div
          class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-200"
        >
          <!-- Botón Cerrar -->
          <button
            type="button"
            @click="cerrarModalBloqueo"
            class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer"
            data-testid="btn-cerrar-bloqueo"
          >
            <X class="w-5 h-5" />
          </button>

          <!-- Cabecera del Modal -->
          <div class="space-y-1 pr-8">
            <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
              <CalendarOff class="w-4 h-4 text-accent" />
              <span>Gestión de Disponibilidad</span>
            </div>
            <h3 class="font-display text-2xl text-ink-marketing font-bold tracking-wide">
              Bloquear Horario
            </h3>
            <p class="text-xs text-muted-marketing">
              Crea una excepción para que ningún cliente pueda reservar citas en tu agenda durante este período.
            </p>
          </div>

          <!-- Selector Tipo de Bloqueo (Día Único vs Rango Multi-Día) -->
          <div class="grid grid-cols-2 gap-2 p-1 bg-bg-marketing/80 border border-border-marketing/60 rounded-2xl">
            <button
              type="button"
              @click="formBloqueo.tipoModal = 'dia'"
              class="px-3 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              :class="formBloqueo.tipoModal === 'dia' ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20' : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
              data-testid="btn-bloqueo-tipo-dia"
            >
              <Clock class="w-3.5 h-3.5" />
              <span>Un solo día</span>
            </button>
            <button
              type="button"
              @click="formBloqueo.tipoModal = 'rango'"
              class="px-3 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              :class="formBloqueo.tipoModal === 'rango' ? 'bg-accent text-bg-marketing shadow-sm shadow-accent/20' : 'text-muted-marketing hover:text-ink-marketing hover:bg-white/5'"
              data-testid="btn-bloqueo-tipo-rango"
            >
              <CalendarRange class="w-3.5 h-3.5" />
              <span>Varios días (Rango)</span>
            </button>
          </div>

          <!-- Formulario de Bloqueo -->
          <form @submit.prevent="guardarBloqueo" class="space-y-4 text-xs" data-testid="form-bloqueo">
            <!-- Caso Rango: Fecha Inicio y Fecha Fin -->
            <div v-if="formBloqueo.tipoModal === 'rango'" class="space-y-3">
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1.5">
                  <label class="font-semibold text-muted-marketing block">Fecha Inicio *</label>
                  <input
                    type="date"
                    v-model="formBloqueo.fecha"
                    required
                    class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing font-mono focus:outline-none focus:border-accent text-sm"
                    data-testid="input-bloqueo-fecha"
                  />
                </div>
                <div class="space-y-1.5">
                  <label class="font-semibold text-muted-marketing block">Fecha Fin *</label>
                  <input
                    type="date"
                    v-model="formBloqueo.fechaFin"
                    :min="formBloqueo.fecha"
                    required
                    class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing font-mono focus:outline-none focus:border-accent text-sm"
                    data-testid="input-bloqueo-fecha-fin"
                  />
                </div>
              </div>

              <!-- Indicador de Días a Bloquear -->
              <div
                v-if="diasBloqueoCalculados > 0"
                class="p-3 bg-accent/10 border border-accent/30 rounded-xl text-accent text-xs flex items-center gap-2"
                data-testid="bloqueo-rango-preview"
              >
                <CalendarDays class="w-4 h-4 shrink-0" />
                <span>
                  Bloquearás <strong>{{ diasBloqueoCalculados }} {{ diasBloqueoCalculados === 1 ? 'día' : 'días consecutivos' }}</strong> (cierre de agenda completo).
                </span>
              </div>
            </div>

            <!-- Caso Día Único: Fecha y Opción de Franja Horaria -->
            <div v-else class="space-y-4">
              <div class="space-y-1.5">
                <label class="font-semibold text-muted-marketing block">Fecha del Bloqueo *</label>
                <input
                  type="date"
                  v-model="formBloqueo.fecha"
                  required
                  class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing font-mono focus:outline-none focus:border-accent text-sm"
                  data-testid="input-bloqueo-fecha"
                />
              </div>

              <!-- Switch: Bloquear Día Completo -->
              <div class="flex items-center justify-between p-3.5 bg-bg-marketing/60 border border-border-marketing/60 rounded-xl">
                <div class="space-y-0.5">
                  <span class="font-semibold text-ink-marketing block">Bloquear todo el día</span>
                  <span class="text-[11px] text-muted-marketing block">Cierre completo de tu jornada laboral (tipo CIERRE)</span>
                </div>
                <label class="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    v-model="formBloqueo.diaCompleto"
                    class="sr-only peer"
                    data-testid="checkbox-bloqueo-dia-completo"
                  />
                  <div class="w-11 h-6 bg-border-marketing/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent"></div>
                </label>
              </div>

              <!-- Rango Horario (cuando no es día completo) -->
              <div v-if="!formBloqueo.diaCompleto" class="grid grid-cols-2 gap-3 p-3.5 bg-bg-marketing/40 border border-border-marketing/40 rounded-xl">
                <div class="space-y-1.5">
                  <label class="font-semibold text-muted-marketing block">Hora Inicio *</label>
                  <input
                    type="time"
                    v-model="formBloqueo.horaInicio"
                    :required="!formBloqueo.diaCompleto"
                    class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                    data-testid="input-bloqueo-hora-inicio"
                  />
                </div>
                <div class="space-y-1.5">
                  <label class="font-semibold text-muted-marketing block">Hora Fin *</label>
                  <input
                    type="time"
                    v-model="formBloqueo.horaFin"
                    :required="!formBloqueo.diaCompleto"
                    class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                    data-testid="input-bloqueo-hora-fin"
                  />
                </div>
              </div>
            </div>

            <!-- Motivo Opcional -->
            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Motivo (Opcional)</label>
              <input
                type="text"
                v-model="formBloqueo.motivo"
                placeholder="Ej: Trámite personal, Almuerzo extendido, etc."
                maxlength="255"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-xs"
                data-testid="input-bloqueo-motivo"
              />
            </div>

            <!-- Error de validación local -->
            <div v-if="errorBloqueoForm" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2" data-testid="error-bloqueo">
              <AlertCircle class="w-4 h-4 shrink-0 text-rose-400" />
              <span>{{ errorBloqueoForm }}</span>
            </div>

            <!-- Botones de Acción -->
            <div class="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                @click="cerrarModalBloqueo"
                class="bg-surface-marketing hover:bg-surface-marketing/80 text-muted-marketing hover:text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl font-semibold transition-colors cursor-pointer"
                data-testid="btn-cancelar-bloqueo"
              >
                Cancelar
              </button>

              <button
                type="submit"
                :disabled="guardandoBloqueo"
                class="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2 rounded-xl transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer"
                data-testid="btn-guardar-bloqueo"
              >
                <Loader2 v-if="guardandoBloqueo" class="w-4 h-4 animate-spin" />
                <CheckCircle v-else class="w-4 h-4" />
                <span>{{ guardandoBloqueo ? 'Guardando...' : 'Confirmar Bloqueo' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Estado de Carga (Skeleton) -->
      <div v-if="cargando" class="space-y-6" data-testid="esqueleto-carga-agenda">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div v-for="i in 4" :key="i" class="h-20 bg-surface-marketing/50 border border-border-marketing rounded-2xl animate-pulse"></div>
        </div>
        <div class="space-y-4 pt-4">
          <div v-for="i in 3" :key="i" class="h-32 bg-surface-marketing/50 border border-border-marketing rounded-2xl animate-pulse"></div>
        </div>
      </div>

      <!-- Estado de Error -->
      <div
        v-else-if="error"
        class="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-8 text-center max-w-lg mx-auto space-y-4 my-8"
        data-testid="estado-error-agenda"
      >
        <div class="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center">
          <AlertCircle class="w-6 h-6" />
        </div>
        <div>
          <h3 class="font-bold text-lg text-ink-marketing">No pudimos cargar tu agenda</h3>
          <p class="text-xs sm:text-sm text-muted-marketing mt-1">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarAgenda"
          class="bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>

      <!-- Contenido Principal de la Agenda -->
      <div v-else class="space-y-8">
        <!-- Tarjetas de Resumen del Período -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4" data-testid="resumen-agenda">
          <div class="bg-surface-marketing/80 border border-border-marketing/80 rounded-2xl p-4 shadow-sm space-y-1">
            <span class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Total Citas</span>
            <p class="text-2xl font-bold font-display text-ink-marketing" data-testid="metrica-total">
              {{ agendaData?.resumen.totalCitas ?? 0 }}
            </p>
          </div>

          <div class="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 shadow-sm space-y-1">
            <span class="text-xs text-emerald-300 font-semibold uppercase tracking-wider">Confirmadas</span>
            <p class="text-2xl font-bold font-display text-emerald-400" data-testid="metrica-confirmadas">
              {{ agendaData?.resumen.confirmadas ?? 0 }}
            </p>
          </div>

          <div class="bg-zinc-500/10 border border-zinc-500/30 rounded-2xl p-4 shadow-sm space-y-1">
            <span class="text-xs text-zinc-300 font-semibold uppercase tracking-wider">Completadas</span>
            <p class="text-2xl font-bold font-display text-zinc-300" data-testid="metrica-completadas">
              {{ agendaData?.resumen.completadas ?? 0 }}
            </p>
          </div>

          <div class="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 shadow-sm space-y-1">
            <span class="text-xs text-rose-300 font-semibold uppercase tracking-wider">Canceladas / No Show</span>
            <p class="text-2xl font-bold font-display text-rose-400" data-testid="metrica-canceladas">
              {{ (agendaData?.resumen.canceladas ?? 0) + (agendaData?.resumen.noShow ?? 0) }}
            </p>
          </div>
        </div>

        <!-- ============================================================ -->
        <!-- VISTA 1: DÍA (Línea de Tiempo Operativa)                       -->
        <!-- ============================================================ -->
        <div v-if="vistaActiva === 'dia'" class="space-y-6">
          <!-- Estado Vacío: Sin citas para el día -->
          <div
            v-if="!agendaData?.citas || agendaData.citas.length === 0"
            class="bg-surface-marketing/40 border border-border-marketing/60 rounded-3xl p-10 sm:p-14 text-center space-y-4 max-w-md mx-auto my-8"
            data-testid="vacio-agenda"
          >
            <div class="w-16 h-16 rounded-full bg-accent/10 border border-accent/30 text-accent mx-auto flex items-center justify-center shadow-inner">
              <Calendar class="w-8 h-8" />
            </div>
            <div>
              <h3 class="font-display text-2xl text-ink-marketing tracking-wider uppercase font-bold">
                Sin citas programadas
              </h3>
              <p class="text-xs sm:text-sm text-muted-marketing mt-1">
                No tienes citas asignadas para {{ periodoLegible }}.
              </p>
            </div>
            <button
              v-if="!esPeriodoActual"
              type="button"
              @click="irAHoy"
              class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 text-accent border border-accent/40 font-semibold px-5 py-2 rounded-xl text-xs transition-colors cursor-pointer"
            >
              <span>Ver Agenda de Hoy</span>
            </button>
          </div>

          <!-- Línea de Tiempo Vertical del Día (ui.md §4.4) -->
          <div v-else class="relative space-y-6 pt-2" data-testid="linea-tiempo-agenda">
            <div class="absolute top-4 bottom-4 left-6 sm:left-24 w-0.5 bg-border-marketing/60 -z-0"></div>

            <div
              v-for="cita in agendaData.citas"
              :key="cita.id"
              class="relative flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-8 z-10"
              :data-testid="`tarjeta-cita-${cita.id}`"
            >
              <!-- Columna Izquierda: Bloque de Hora y Duración -->
              <div class="flex items-center sm:flex-col sm:items-end gap-3 sm:gap-1 sm:w-20 shrink-0">
                <div
                  class="w-12 h-12 sm:w-auto sm:h-auto sm:p-0 rounded-full bg-bg-marketing border-2 border-accent flex items-center justify-center text-xs font-bold text-accent shadow-sm"
                >
                  <span class="sm:hidden text-xs">{{ cita.horaInicio }}</span>
                  <span class="hidden sm:inline text-base font-mono font-bold">{{ cita.horaInicio }}</span>
                </div>
                <span class="text-xs text-muted-marketing font-mono hidden sm:inline">{{ cita.horaFin }}</span>
                <span class="text-[11px] text-muted-marketing font-medium bg-surface-marketing border border-border-marketing/60 px-2 py-0.5 rounded-md">
                  {{ cita.duracionMinutos }}m
                </span>
              </div>

              <!-- Columna Derecha: Tarjeta de Cita -->
              <div
                class="flex-1 bg-surface-marketing border border-border-marketing/80 hover:border-accent/40 rounded-2xl p-5 sm:p-6 transition-all duration-200 shadow-md relative overflow-hidden space-y-4"
                :class="{
                  'ring-2 ring-accent/60 bg-surface-marketing/95': estaEnCurso(cita.fechaHoraInicio, cita.fechaHoraFin),
                  'opacity-75 bg-surface-marketing/40': cita.estado === 'CANCELADA' || cita.estado === 'NO_SHOW',
                }"
              >
                <!-- Borde decorativo superior según estado -->
                <div
                  class="absolute top-0 left-0 right-0 h-1"
                  :class="[
                    cita.estado === 'COMPLETADA' ? 'bg-zinc-500' :
                    cita.estado === 'CANCELADA' || cita.estado === 'NO_SHOW' ? 'bg-rose-500' :
                    'bg-gradient-to-r from-accent to-emerald-400'
                  ]"
                ></div>

                <!-- Cabecera de la Tarjeta: Servicio + Estado -->
                <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-border-marketing/60 pb-3">
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-xs font-mono font-bold bg-accent/10 text-accent px-2.5 py-0.5 rounded-full border border-accent/20">
                        #{{ cita.id.slice(0, 8).toUpperCase() }}
                      </span>
                      <span
                        v-if="estaEnCurso(cita.fechaHoraInicio, cita.fechaHoraFin)"
                        class="text-xs font-bold bg-accent text-bg-marketing px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm"
                      >
                        <span class="w-1.5 h-1.5 rounded-full bg-bg-marketing animate-ping"></span>
                        <span>En curso</span>
                      </span>
                      <span
                        v-if="cita.reprogramadaAt"
                        class="text-[11px] text-accent bg-accent/10 border border-accent/20 px-2 py-0.5 rounded-full flex items-center gap-1"
                      >
                        <RotateCcw class="w-3 h-3" />
                        <span>Reprogramada</span>
                      </span>
                    </div>
                    <h3 class="font-bold text-xl text-ink-marketing mt-1.5" data-testid="cita-servicio-nombre">
                      {{ cita.servicio.nombre }}
                    </h3>
                    <p v-if="cita.servicio.descripcion" class="text-xs text-muted-marketing line-clamp-1 mt-0.5">
                      {{ cita.servicio.descripcion }}
                    </p>
                  </div>

                  <div class="self-start sm:self-auto">
                    <ReservaEstadoBadge :estado="cita.estado" />
                  </div>
                </div>

                <!-- Cuerpo: Datos del Cliente y Desglose Financiero -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <!-- Información del Cliente -->
                  <div class="space-y-2 bg-bg-marketing/40 border border-border-marketing/40 rounded-xl p-3.5">
                    <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-marketing">Cliente</span>
                    <div class="space-y-1 pt-0.5">
                      <p class="font-bold text-ink-marketing text-sm" data-testid="cita-cliente-nombre">
                        {{ cita.cliente.nombre }}
                      </p>
                      <div class="flex flex-wrap items-center gap-3 pt-1">
                        <a
                          v-if="cita.cliente.telefono"
                          :href="`tel:${cita.cliente.telefono}`"
                          class="inline-flex items-center gap-1.5 text-accent hover:underline font-semibold"
                          data-testid="cita-cliente-telefono"
                        >
                          <Phone class="w-3.5 h-3.5" />
                          <span>{{ cita.cliente.telefono }}</span>
                        </a>
                        <span v-else class="text-muted-marketing italic">Sin teléfono</span>

                        <span class="text-muted-marketing flex items-center gap-1 truncate" :title="cita.cliente.email">
                          <Mail class="w-3.5 h-3.5 shrink-0" />
                          <span class="truncate">{{ cita.cliente.email }}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <!-- Detalle de Pago y Saldo en Local -->
                  <div class="space-y-2 bg-bg-marketing/40 border border-border-marketing/40 rounded-xl p-3.5">
                    <span class="text-[11px] font-semibold uppercase tracking-wider text-muted-marketing">Detalle de Cobro</span>
                    <div class="space-y-1 pt-0.5">
                      <div class="flex justify-between items-center">
                        <span class="text-muted-marketing">Precio Total:</span>
                        <span class="font-bold text-ink-marketing">S/ {{ Number(cita.precioSnapshot).toFixed(2) }}</span>
                      </div>
                      <div v-if="cita.pago" class="flex justify-between items-center">
                        <span class="text-emerald-400 font-medium">Abono Online ({{ cita.pago.medioPago }}):</span>
                        <span class="font-bold text-emerald-400">S/ {{ Number(cita.pago.montoAbono).toFixed(2) }}</span>
                      </div>
                      <div
                        v-if="cita.pago && Number(cita.pago.saldoPendiente) > 0"
                        class="flex justify-between items-center pt-1 border-t border-border-marketing/40 text-accent font-semibold"
                      >
                        <span>Saldo por Cobrar en Local:</span>
                        <span class="font-bold text-sm">S/ {{ Number(cita.pago.saldoPendiente).toFixed(2) }}</span>
                      </div>
                      <div
                        v-else-if="cita.pago && Number(cita.pago.saldoPendiente) === 0"
                        class="text-[11px] text-emerald-300 font-medium pt-1"
                      >
                        ✓ Servicio 100% pagado online
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Pie de Tarjeta: Acciones del Peluquero (F-22 / UI §4.4) -->
                <div
                  v-if="cita.estado === 'CONFIRMADA'"
                  class="pt-3 border-t border-border-marketing/60 flex flex-wrap items-center justify-end gap-3"
                >
                  <button
                    type="button"
                    @click="ejecutarAccion(cita.id, 'no-show')"
                    :disabled="accionandoId === cita.id"
                    class="min-h-[44px] inline-flex items-center gap-2 bg-surface-marketing hover:bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:border-rose-500/60 px-4 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
                    :data-testid="`btn-no-show-${cita.id}`"
                  >
                    <Loader2 v-if="accionandoId === cita.id && accionActual === 'no-show'" class="w-4 h-4 animate-spin" />
                    <UserX v-else class="w-4 h-4" />
                    <span>No se presentó</span>
                  </button>

                  <button
                    type="button"
                    @click="ejecutarAccion(cita.id, 'completar')"
                    :disabled="accionandoId === cita.id"
                    class="min-h-[44px] inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2 rounded-xl text-xs transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer"
                    :data-testid="`btn-completar-${cita.id}`"
                  >
                    <Loader2 v-if="accionandoId === cita.id && accionActual === 'completar'" class="w-4 h-4 animate-spin" />
                    <CheckCircle v-else class="w-4 h-4" />
                    <span>Completar Cita</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ============================================================ -->
        <!-- VISTA 2: SEMANA (Grilla de 7 Días)                           -->
        <!-- ============================================================ -->
        <div v-else-if="vistaActiva === 'semana'" class="space-y-6" data-testid="vista-semana-agenda">
          <div class="grid grid-cols-1 md:grid-cols-7 gap-3">
            <div
              v-for="diaSemana in diasDeLaSemana"
              :key="diaSemana.fecha"
              class="bg-surface-marketing border rounded-2xl p-3.5 space-y-3 flex flex-col transition-all"
              :class="diaSemana.esHoy ? 'border-accent/80 shadow-md ring-1 ring-accent/30' : 'border-border-marketing/70'"
              :data-testid="`columna-dia-${diaSemana.fecha}`"
            >
              <!-- Cabecera del Día en la Semana -->
              <div class="flex items-center justify-between border-b border-border-marketing/50 pb-2">
                <div>
                  <span class="text-xs font-bold uppercase tracking-wider block" :class="diaSemana.esHoy ? 'text-accent' : 'text-muted-marketing'">
                    {{ diaSemana.nombreDia }}
                  </span>
                  <span class="text-sm font-display font-bold text-ink-marketing">
                    {{ diaSemana.diaMes }}
                  </span>
                </div>
                <button
                  type="button"
                  @click="saltarADia(diaSemana.fecha)"
                  class="text-[11px] font-semibold bg-white/5 hover:bg-accent hover:text-bg-marketing text-muted-marketing px-2 py-1 rounded-lg transition-colors cursor-pointer"
                  title="Ver detalle del día"
                >
                  Ver Día
                </button>
              </div>

              <!-- Contador y Lista de Citas del Día -->
              <div class="flex-1 space-y-2">
                <div v-if="diaSemana.citas.length === 0" class="py-4 text-center text-xs text-muted-marketing/60 italic">
                  Sin citas
                </div>
                <div
                  v-for="cita in diaSemana.citas"
                  :key="cita.id"
                  class="p-2.5 rounded-xl border text-xs space-y-1.5 bg-bg-marketing/60 transition-all hover:border-accent/50 cursor-pointer"
                  :class="[
                    cita.estado === 'COMPLETADA' ? 'border-zinc-700/60' :
                    cita.estado === 'CANCELADA' || cita.estado === 'NO_SHOW' ? 'border-rose-900/40 opacity-70' :
                    'border-accent/40 bg-accent/5'
                  ]"
                  @click="saltarADia(diaSemana.fecha)"
                >
                  <div class="flex items-center justify-between font-mono text-[11px]">
                    <span class="font-bold text-accent">{{ cita.horaInicio }}</span>
                    <span class="text-[10px] px-1.5 py-0.2 rounded" :class="estadoBadgeColor(cita.estado)">
                      {{ cita.estado }}
                    </span>
                  </div>
                  <p class="font-semibold text-ink-marketing truncate text-xs">{{ cita.cliente.nombre }}</p>
                  <p class="text-[11px] text-muted-marketing truncate">{{ cita.servicio.nombre }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ============================================================ -->
        <!-- VISTA 3: MES / RANGO (Calendario + Buscador + Historial)       -->
        <!-- ============================================================ -->
        <div v-else-if="vistaActiva === 'mes'" class="space-y-6" data-testid="vista-mes-agenda">
          <!-- Filtro y Buscador de Citas del Mes -->
          <div class="flex flex-col sm:flex-row gap-3 items-center justify-between bg-surface-marketing/60 border border-border-marketing/60 p-4 rounded-2xl">
            <!-- Input de Búsqueda -->
            <div class="relative w-full sm:w-72">
              <input
                type="text"
                v-model="busquedaFiltro"
                placeholder="Buscar cliente, servicio o #ID..."
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-9 pr-3.5 py-2 text-xs text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent"
                data-testid="input-buscar-mes"
              />
              <Search class="w-4 h-4 text-muted-marketing absolute left-3 top-2.5 pointer-events-none" />
            </div>

            <!-- Filtro de Estado -->
            <div class="flex items-center gap-2 w-full sm:w-auto">
              <span class="text-xs text-muted-marketing font-semibold shrink-0">Filtrar:</span>
              <select
                v-model="filtroEstado"
                class="bg-bg-marketing border border-border-marketing/80 rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer"
                data-testid="select-filtro-estado"
              >
                <option value="TODAS">Todas las Citas</option>
                <option value="CONFIRMADA">Confirmadas</option>
                <option value="COMPLETADA">Completadas</option>
                <option value="CANCELADA">Canceladas</option>
                <option value="NO_SHOW">No Show</option>
              </select>
            </div>
          </div>

          <!-- Listado Agrupado de Citas del Mes -->
          <div v-if="citasFiltradasMes.length === 0" class="bg-surface-marketing/40 border border-border-marketing/60 rounded-3xl p-10 text-center space-y-3">
            <CalendarRange class="w-10 h-10 text-muted-marketing mx-auto" />
            <p class="text-sm font-semibold text-ink-marketing">No se encontraron citas para los filtros seleccionados.</p>
            <p class="text-xs text-muted-marketing">Intenta cambiando el término de búsqueda o el mes de consulta.</p>
          </div>

          <div v-else class="space-y-4" data-testid="lista-citas-mes">
            <div
              v-for="cita in citasFiltradasMes"
              :key="cita.id"
              class="bg-surface-marketing border border-border-marketing/80 hover:border-accent/50 rounded-2xl p-4 sm:p-5 transition-all shadow-sm space-y-3"
              :data-testid="`cita-mes-${cita.id}`"
            >
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-marketing/40 pb-2.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-mono font-bold text-accent bg-accent/10 px-2.5 py-0.5 rounded-full border border-accent/20">
                    #{{ cita.id.slice(0, 8).toUpperCase() }}
                  </span>
                  <span class="text-xs font-semibold text-ink-marketing flex items-center gap-1.5">
                    <Calendar class="w-3.5 h-3.5 text-accent" />
                    <span>{{ formatearFechaLegible(cita.fechaHoraInicio) }}</span>
                  </span>
                  <span class="text-xs font-mono font-bold text-muted-marketing bg-bg-marketing px-2 py-0.5 rounded-md border border-border-marketing/40">
                    {{ cita.horaInicio }} - {{ cita.horaFin }}
                  </span>
                </div>
                <div>
                  <ReservaEstadoBadge :estado="cita.estado" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <!-- Cliente -->
                <div>
                  <span class="text-[11px] text-muted-marketing font-semibold uppercase block">Cliente</span>
                  <p class="font-bold text-ink-marketing mt-0.5">{{ cita.cliente.nombre }}</p>
                  <p class="text-muted-marketing text-[11px]">{{ cita.cliente.telefono || 'Sin teléfono' }}</p>
                </div>
                <!-- Servicio -->
                <div>
                  <span class="text-[11px] text-muted-marketing font-semibold uppercase block">Servicio</span>
                  <p class="font-bold text-ink-marketing mt-0.5">{{ cita.servicio.nombre }}</p>
                  <p class="text-muted-marketing text-[11px]">{{ cita.duracionMinutos }} min • S/ {{ Number(cita.precioSnapshot).toFixed(2) }}</p>
                </div>
                <!-- Pago / Acciones -->
                <div class="flex flex-col justify-between items-start sm:items-end">
                  <div class="text-right">
                    <span class="text-[11px] text-muted-marketing font-semibold uppercase block">Pago</span>
                    <span v-if="cita.pago" class="font-bold text-emerald-400">
                      Abono: S/ {{ Number(cita.pago.montoAbono).toFixed(2) }} ({{ cita.pago.medioPago }})
                    </span>
                    <span v-else class="text-muted-marketing italic">Pendiente</span>
                  </div>

                  <!-- Botones de Acción si está CONFIRMADA -->
                  <div v-if="cita.estado === 'CONFIRMADA'" class="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      @click="ejecutarAccion(cita.id, 'no-show')"
                      :disabled="accionandoId === cita.id"
                      class="text-[11px] font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 px-3 py-1 rounded-lg transition-colors cursor-pointer"
                    >
                      No Show
                    </button>
                    <button
                      type="button"
                      @click="ejecutarAccion(cita.id, 'completar')"
                      :disabled="accionandoId === cita.id"
                      class="text-[11px] font-bold bg-accent hover:bg-accent-hover text-bg-marketing px-3 py-1 rounded-lg transition-colors cursor-pointer shadow-sm"
                    >
                      Completar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Calendar,
  CalendarDays,
  CalendarRange,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  Phone,
  Mail,
  RotateCcw,
  AlertCircle,
  CheckCircle,
  UserX,
  Loader2,
  Search,
  X,
  Bell,
} from 'lucide-vue-next';
import AppHeader from '../components/AppHeader.vue';
import ReservaEstadoBadge from '../components/ReservaEstadoBadge.vue';

export interface NotificacionAgendaItem {
  id: string;
  reservaId: string;
  codigo: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  clienteEmail: string;
  servicioNombre: string;
  servicioDuracionMinutos: number;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  montoAbonado: string;
  confirmadaAt: string;
}

export interface ClienteAgenda {
  id: string;
  nombre: string;
  telefono: string;
  email: string;
}

export interface ServicioAgenda {
  id: string;
  nombre: string;
  descripcion?: string | null;
  duracionMinutos: number;
  precio: string;
}

export interface PagoAgenda {
  id: string;
  estado: string;
  montoAbono: string;
  saldoPendiente: string;
  medioPago: string;
  culqiChargeId?: string | null;
}

export interface CitaAgenda {
  id: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  horaInicio: string;
  horaFin: string;
  duracionMinutos: number;
  estado: string;
  precioSnapshot: string;
  reprogramadaAt: string | null;
  cliente: ClienteAgenda;
  servicio: ServicioAgenda;
  pago: PagoAgenda | null;
}

export interface AgendaData {
  fecha: string;
  fechaInicio?: string;
  fechaFin?: string;
  vista?: 'dia' | 'semana' | 'mes' | 'rango';
  peluquero: {
    id: string;
    nombre: string;
    especialidad: string | null;
    fotoUrl: string | null;
  };
  resumen: {
    totalCitas: number;
    confirmadas: number;
    completadas: number;
    canceladas: number;
    noShow: number;
    ingresosTotales?: number;
  };
  citas: CitaAgenda[];
}

const rawRoute = useRoute();
const rawRouter = useRouter();

const obtenerHoyLimaStr = (): string => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
};

const queryFecha = rawRoute?.query?.fecha;
const queryVista = rawRoute?.query?.vista;

const vistaActiva = ref<'dia' | 'semana' | 'mes'>(
  queryVista === 'semana' || queryVista === 'mes' ? queryVista : 'dia',
);

const fechaSeleccionada = ref<string>(
  (typeof queryFecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(queryFecha))
    ? queryFecha
    : obtenerHoyLimaStr(),
);

const cargando = ref(true);
const error = ref(false);
const errorMensaje = ref('No pudimos cargar tu agenda.');
const agendaData = ref<AgendaData | null>(null);

// Filtros para la vista mes
const busquedaFiltro = ref('');
const filtroEstado = ref('TODAS');

// Estados de acción interactiva (Completar / No-Show)
const accionandoId = ref<string | null>(null);
const accionActual = ref<'completar' | 'no-show' | null>(null);
const toastMensaje = ref<string | null>(null);
const toastTipo = ref<'exito' | 'error'>('exito');

// Estados para Modal de Bloquear Horario (T-055 / F-23)
const modalBloqueoAbierto = ref(false);
const guardandoBloqueo = ref(false);
const errorBloqueoForm = ref<string | null>(null);
const formBloqueo = ref({
  tipoModal: 'dia' as 'dia' | 'rango',
  fecha: obtenerHoyLimaStr(),
  fechaFin: '',
  diaCompleto: true,
  horaInicio: '09:00',
  horaFin: '13:00',
  motivo: '',
});

const diasBloqueoCalculados = computed(() => {
  if (formBloqueo.value.tipoModal !== 'rango' || !formBloqueo.value.fecha || !formBloqueo.value.fechaFin) return 1;
  if (formBloqueo.value.fechaFin < formBloqueo.value.fecha) return 0;
  const [y1 = 2026, m1 = 1, d1 = 1] = formBloqueo.value.fecha.split('-').map(Number);
  const [y2 = 2026, m2 = 1, d2 = 1] = formBloqueo.value.fechaFin.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24)) + 1;
});

const cambiarVista = (nuevaVista: 'dia' | 'semana' | 'mes') => {
  vistaActiva.value = nuevaVista;
  if (rawRouter?.replace && rawRoute?.query) {
    rawRouter.replace({
      query: { ...rawRoute.query, vista: nuevaVista, fecha: fechaSeleccionada.value },
    });
  }
  cargarAgenda();
};

const saltarADia = (fecha: string) => {
  fechaSeleccionada.value = fecha;
  vistaActiva.value = 'dia';
  if (rawRouter?.replace && rawRoute?.query) {
    rawRouter.replace({
      query: { ...rawRoute.query, vista: 'dia', fecha },
    });
  }
  cargarAgenda();
};

const abrirModalBloqueo = () => {
  const fBase = fechaSeleccionada.value || obtenerHoyLimaStr();
  formBloqueo.value = {
    tipoModal: 'dia',
    fecha: fBase,
    fechaFin: fBase,
    diaCompleto: true,
    horaInicio: '09:00',
    horaFin: '13:00',
    motivo: '',
  };
  errorBloqueoForm.value = null;
  modalBloqueoAbierto.value = true;
};

const cerrarModalBloqueo = () => {
  modalBloqueoAbierto.value = false;
  errorBloqueoForm.value = null;
};

const guardarBloqueo = async () => {
  try {
    errorBloqueoForm.value = null;

    if (!formBloqueo.value.fecha) {
      errorBloqueoForm.value = 'Debes seleccionar una fecha de inicio.';
      return;
    }

    if (formBloqueo.value.tipoModal === 'rango') {
      if (!formBloqueo.value.fechaFin) {
        errorBloqueoForm.value = 'Debes seleccionar una fecha de fin.';
        return;
      }
      if (formBloqueo.value.fechaFin < formBloqueo.value.fecha) {
        errorBloqueoForm.value = 'La fecha de fin no puede ser anterior a la fecha de inicio.';
        return;
      }
    } else {
      if (!formBloqueo.value.diaCompleto) {
        if (!formBloqueo.value.horaInicio || !formBloqueo.value.horaFin) {
          errorBloqueoForm.value = 'Debes indicar hora de inicio y fin.';
          return;
        }
        if (formBloqueo.value.horaFin <= formBloqueo.value.horaInicio) {
          errorBloqueoForm.value = 'La hora de fin debe ser posterior a la hora de inicio.';
          return;
        }
      }
    }

    guardandoBloqueo.value = true;

    const payload: any = {
      fecha: formBloqueo.value.fecha,
      motivo: formBloqueo.value.motivo.trim() ? formBloqueo.value.motivo.trim() : null,
    };

    if (formBloqueo.value.tipoModal === 'rango') {
      payload.fechaFin = formBloqueo.value.fechaFin;
      payload.horaInicio = null;
      payload.horaFin = null;
    } else {
      payload.fechaFin = null;
      payload.horaInicio = formBloqueo.value.diaCompleto ? null : formBloqueo.value.horaInicio;
      payload.horaFin = formBloqueo.value.diaCompleto ? null : formBloqueo.value.horaFin;
    }

    const res = await fetch('/api/panel/bloqueos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al guardar el bloqueo de horario.');
    }

    cerrarModalBloqueo();
    
    let mensajeToast = 'Bloqueo registrado con éxito.';
    if (data?.diasBloqueados && data.diasBloqueados > 1) {
      mensajeToast = `Bloqueo de ${data.diasBloqueados} días continuos registrado con éxito.`;
    } else if (data?.tipo === 'CIERRE') {
      mensajeToast = 'Día completo bloqueado con éxito.';
    } else {
      mensajeToast = 'Rango horario bloqueado con éxito.';
    }

    mostrarToast(mensajeToast, 'exito');

    await cargarAgenda();
  } catch (err: any) {
    errorBloqueoForm.value = err?.message || 'Ocurrió un error al procesar el bloqueo.';
  } finally {
    guardandoBloqueo.value = false;
  }
};

let toastTimeout: any = null;
const mostrarToast = (mensaje: string, tipo: 'exito' | 'error' = 'exito') => {
  toastMensaje.value = mensaje;
  toastTipo.value = tipo;
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastMensaje.value = null;
  }, 4000);
};

const esPeriodoActual = computed(() => {
  const hoy = obtenerHoyLimaStr();
  if (vistaActiva.value === 'dia') {
    return fechaSeleccionada.value === hoy;
  }
  if (vistaActiva.value === 'semana') {
    const fInicio = agendaData.value?.fechaInicio;
    const fFin = agendaData.value?.fechaFin;
    return fInicio && fFin ? hoy >= fInicio && hoy <= fFin : false;
  }
  if (vistaActiva.value === 'mes') {
    return fechaSeleccionada.value.slice(0, 7) === hoy.slice(0, 7);
  }
  return false;
});

const periodoLegible = computed(() => {
  if (!fechaSeleccionada.value) return '';
  const partes = fechaSeleccionada.value.split('-').map(Number);
  const y = partes[0] || 2026;
  const m = partes[1] || 1;
  const d = partes[2] || 1;
  const fechaObj = new Date(y, m - 1, d, 12, 0, 0);

  if (vistaActiva.value === 'dia') {
    return fechaObj.toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  if (vistaActiva.value === 'semana') {
    const fInicio = agendaData.value?.fechaInicio;
    const fFin = agendaData.value?.fechaFin;
    if (fInicio && fFin) {
      const p1 = fInicio.split('-').map(Number);
      const p2 = fFin.split('-').map(Number);
      const d1 = p1[2] || 1;
      const d2 = p2[2] || 1;
      const mNombre = fechaObj.toLocaleDateString('es-PE', { month: 'short' });
      return `Semana del ${d1} al ${d2} de ${mNombre} ${y}`;
    }
    return `Semana de ${fechaObj.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })}`;
  }

  // Vista Mes
  return fechaObj.toLocaleDateString('es-PE', {
    month: 'long',
    year: 'numeric',
  });
});

const estaEnCurso = (inicioIso: string, finIso: string): boolean => {
  const ahoraMs = Date.now();
  const inicioMs = new Date(inicioIso).getTime();
  const finMs = new Date(finIso).getTime();
  return ahoraMs >= inicioMs && ahoraMs < finMs;
};

const formatearFechaLegible = (isoStr: string) => {
  const dt = new Date(isoStr);
  return dt.toLocaleDateString('es-PE', {
    timeZone: 'America/Lima',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
};

const estadoBadgeColor = (estado: string) => {
  switch (estado) {
    case 'CONFIRMADA':
      return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    case 'COMPLETADA':
      return 'bg-zinc-600/30 text-zinc-300 border border-zinc-500/30';
    case 'CANCELADA':
    case 'NO_SHOW':
      return 'bg-rose-500/20 text-rose-300 border border-rose-500/30';
    default:
      return 'bg-accent/20 text-accent';
  }
};

// Generar array de los 7 días de la semana con sus citas agrupadas
const diasDeLaSemana = computed(() => {
  const fInicioStr = agendaData.value?.fechaInicio || fechaSeleccionada.value;
  const partes = fInicioStr.split('-').map(Number);
  const y = partes[0] || 2026;
  const m = partes[1] || 1;
  const d = partes[2] || 1;
  const lunes = new Date(y, m - 1, d, 12, 0, 0);
  const hoyStr = obtenerHoyLimaStr();

  const dias = [];
  for (let i = 0; i < 7; i++) {
    const curDate = new Date(lunes);
    curDate.setDate(lunes.getDate() + i);

    const curIsoStr = `${curDate.getFullYear()}-${String(curDate.getMonth() + 1).padStart(2, '0')}-${String(curDate.getDate()).padStart(2, '0')}`;
    const nombreDia = curDate.toLocaleDateString('es-PE', { weekday: 'short' });
    const diaMes = curDate.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });

    const citasDelDia = (agendaData.value?.citas || []).filter((c) => {
      const cDateLima = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(c.fechaHoraInicio));
      return cDateLima === curIsoStr;
    });

    dias.push({
      fecha: curIsoStr,
      nombreDia,
      diaMes,
      esHoy: curIsoStr === hoyStr,
      citas: citasDelDia,
    });
  }
  return dias;
});

// Citas filtradas en la vista mes
const citasFiltradasMes = computed(() => {
  const list = agendaData.value?.citas || [];
  return list.filter((cita) => {
    // Filtro estado
    if (filtroEstado.value !== 'TODAS' && cita.estado !== filtroEstado.value) {
      return false;
    }
    // Filtro búsqueda
    if (busquedaFiltro.value.trim()) {
      const q = busquedaFiltro.value.trim().toLowerCase();
      const matchCliente = cita.cliente.nombre.toLowerCase().includes(q);
      const matchServicio = cita.servicio.nombre.toLowerCase().includes(q);
      const matchId = cita.id.toLowerCase().includes(q);
      const matchTel = cita.cliente.telefono?.toLowerCase().includes(q);
      if (!matchCliente && !matchServicio && !matchId && !matchTel) {
        return false;
      }
    }
    return true;
  });
});

const cargarAgenda = async () => {
  try {
    cargando.value = true;
    error.value = false;

    const res = await fetch(`/api/panel/agenda?vista=${vistaActiva.value}&fecha=${fechaSeleccionada.value}`);

    if (res.status === 401) {
      if (rawRouter?.push) {
        rawRouter.push('/login?redirect=/panel/agenda');
      }
      return;
    }

    if (res.status === 403) {
      errorMensaje.value = 'No tienes permiso para acceder a la agenda del peluquero.';
      throw new Error(errorMensaje.value);
    }

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error?.message || 'Error al cargar la agenda.');
    }

    const data: AgendaData = await res.json();
    agendaData.value = data;
  } catch (err: any) {
    error.value = true;
    errorMensaje.value = err?.message || 'Error al conectar con el servidor.';
  } finally {
    cargando.value = false;
  }
};

const ejecutarAccion = async (citaId: string, tipo: 'completar' | 'no-show') => {
  try {
    accionandoId.value = citaId;
    accionActual.value = tipo;

    const res = await fetch(`/api/panel/agenda/${citaId}/${tipo}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || `Error al marcar la cita como ${tipo}.`);
    }

    // Actualizar localmente el estado de la cita
    if (agendaData.value) {
      const cita = agendaData.value.citas.find((c) => c.id === citaId);
      if (cita) {
        const nuevoEstado = tipo === 'completar' ? 'COMPLETADA' : 'NO_SHOW';
        cita.estado = nuevoEstado;
        if (agendaData.value.resumen.confirmadas > 0) {
          agendaData.value.resumen.confirmadas--;
        }
        if (tipo === 'completar') {
          agendaData.value.resumen.completadas++;
        } else {
          agendaData.value.resumen.noShow++;
        }
      }
    }

    mostrarToast(
      tipo === 'completar'
        ? 'Cita completada con éxito.'
        : 'Cita marcada como inasistencia (No se presentó).',
      'exito',
    );
  } catch (err: any) {
    mostrarToast(err?.message || 'Ocurrió un error al procesar la acción.', 'error');
  } finally {
    accionandoId.value = null;
    accionActual.value = null;
  }
};

const onFechaCambiada = () => {
  if (rawRouter?.replace && rawRoute?.query) {
    rawRouter.replace({
      query: { ...rawRoute.query, fecha: fechaSeleccionada.value, vista: vistaActiva.value },
    });
  }
  cargarAgenda();
};

const irAHoy = () => {
  fechaSeleccionada.value = obtenerHoyLimaStr();
  onFechaCambiada();
};

const irPeriodoAnterior = () => {
  const partes = fechaSeleccionada.value.split('-').map(Number);
  const y = partes[0] || 2026;
  const m = partes[1] || 1;
  const d = partes[2] || 1;
  const dt = new Date(y, m - 1, d, 12, 0, 0);

  if (vistaActiva.value === 'dia') {
    dt.setDate(dt.getDate() - 1);
  } else if (vistaActiva.value === 'semana') {
    dt.setDate(dt.getDate() - 7);
  } else if (vistaActiva.value === 'mes') {
    dt.setMonth(dt.getMonth() - 1);
  }

  fechaSeleccionada.value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  onFechaCambiada();
};

const irPeriodoSiguiente = () => {
  const partes = fechaSeleccionada.value.split('-').map(Number);
  const y = partes[0] || 2026;
  const m = partes[1] || 1;
  const d = partes[2] || 1;
  const dt = new Date(y, m - 1, d, 12, 0, 0);

  if (vistaActiva.value === 'dia') {
    dt.setDate(dt.getDate() + 1);
  } else if (vistaActiva.value === 'semana') {
    dt.setDate(dt.getDate() + 7);
  } else if (vistaActiva.value === 'mes') {
    dt.setMonth(dt.getMonth() + 1);
  }

  fechaSeleccionada.value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  onFechaCambiada();
};

// ============================================================================
// LÓGICA DE NOTIFICACIONES IN-APP (T-077)
// ============================================================================
const panelNotifRef = ref<HTMLElement | null>(null);
const panelNotificacionesAbierto = ref(false);
const cargandoNotificaciones = ref(false);
const notificaciones = ref<NotificacionAgendaItem[]>([]);
const vistasIds = ref<Set<string>>(new Set());

const obtenerClaveStorage = (): string => {
  const peluqueroId = agendaData.value?.peluquero?.id || 'default';
  return `sodix_notificaciones_vistas_${peluqueroId}`;
};

const notificacionesNoVistas = computed(() => {
  return notificaciones.value.filter((n) => !vistasIds.value.has(n.reservaId));
});

const conteoNoVistas = computed(() => notificacionesNoVistas.value.length);

const togglePanelNotificaciones = () => {
  panelNotificacionesAbierto.value = !panelNotificacionesAbierto.value;
};

const marcarTodasComoVistas = () => {
  const newSet = new Set(vistasIds.value);
  for (const n of notificaciones.value) {
    newSet.add(n.reservaId);
  }
  vistasIds.value = newSet;
  try {
    const key = obtenerClaveStorage();
    localStorage.setItem(key, JSON.stringify(Array.from(newSet)));
  } catch {
    // Silencioso en caso de fallback
  }
};

const formatearFechaHoraCita = (isoString: string): string => {
  try {
    const d = new Date(isoString);
    const diaMes = d.toLocaleDateString('es-PE', {
      timeZone: 'America/Lima',
      day: 'numeric',
      month: 'short',
    });
    const hora = d.toLocaleTimeString('es-PE', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${diaMes}, ${hora}`;
  } catch {
    return isoString;
  }
};

const irACitaEnAgenda = (isoString: string) => {
  try {
    const d = new Date(isoString);
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    fechaSeleccionada.value = formatter.format(d);
    vistaActiva.value = 'dia';
    panelNotificacionesAbierto.value = false;
    cargarAgenda();
  } catch {
    // Silencioso
  }
};

const cargarNotificaciones = async () => {
  try {
    cargandoNotificaciones.value = true;
    try {
      const key = obtenerClaveStorage();
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          vistasIds.value = new Set(parsed);
        }
      }
    } catch {
      // Ignorar fallo de almacenamiento
    }

    const res = await fetch('/api/panel/notificaciones');
    if (res.ok) {
      const data = await res.json();
      notificaciones.value = data.notificaciones || [];
    }
  } catch (err) {
    console.warn('Error al consultar notificaciones:', err);
  } finally {
    cargandoNotificaciones.value = false;
  }
};

const handleClickOutsideNotif = (e: MouseEvent) => {
  if (panelNotifRef.value && !panelNotifRef.value.contains(e.target as Node)) {
    panelNotificacionesAbierto.value = false;
  }
};

onMounted(() => {
  cargarAgenda();
  cargarNotificaciones();
  if (typeof document !== 'undefined') {
    document.addEventListener('click', handleClickOutsideNotif);
  }
});

onUnmounted(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('click', handleClickOutsideNotif);
  }
});
</script>
