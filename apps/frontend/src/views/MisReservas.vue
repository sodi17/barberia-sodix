<template>
  <div class="min-h-screen bg-bg-marketing text-ink-marketing font-sans flex flex-col selection:bg-accent selection:text-bg-marketing">
    <!-- Header de la Aplicación -->
    <AppHeader />

    <main class="flex-1 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full pb-24 md:pb-12">
      <!-- Encabezado Principal -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 border-b border-border-marketing/60 pb-6">
        <div>
          <h1 class="font-display text-3xl sm:text-4xl text-accent tracking-wider uppercase font-bold" data-testid="titulo-mis-reservas">
            Mis Reservas
          </h1>
          <p class="text-muted-marketing text-sm sm:text-base mt-1">
            Consulta tus citas programadas y el historial de tus visitas a Barbería Sodix.
          </p>
        </div>

        <router-link
          :to="tenantStore.tenantPath('/reservar')"
          class="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground font-semibold px-6 py-2.5 rounded-xl text-sm transition-all duration-200 shadow-md shadow-primary/20 shrink-0 cursor-pointer"
          data-testid="btn-nueva-reserva-header"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Nueva Cita</span>
        </router-link>
      </div>

      <!-- Toast Flotante de Notificación -->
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
          class="mb-6 p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 flex items-center justify-between shadow-xl"
          data-testid="toast-notificacion"
        >
          <div class="flex items-center gap-3 text-sm">
            <svg class="w-5 h-5 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span class="font-medium">{{ toastMensaje }}</span>
          </div>
          <button
            @click="toastMensaje = null"
            class="text-emerald-400 hover:text-emerald-200 p-1 transition-colors cursor-pointer"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </transition>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="space-y-4" data-testid="esqueleto-carga">
        <div v-for="i in 3" :key="i" class="bg-surface-marketing/50 border border-border-marketing rounded-2xl p-6 animate-pulse h-40"></div>
      </div>

      <!-- Estado de Error -->
      <div
        v-else-if="error"
        class="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-8 text-center max-w-xl mx-auto space-y-4"
        data-testid="estado-error"
      >
        <div class="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div>
          <h3 class="font-bold text-lg text-ink-marketing">No pudimos cargar tus reservas</h3>
          <p class="text-sm text-muted-marketing mt-1">Ocurrió un error al conectar con el servidor. Intenta de nuevo.</p>
        </div>
        <button
          @click="cargarReservas"
          class="bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-6 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>

      <!-- Contenido Principal con Buscador y Pestañas -->
      <div v-else class="space-y-6">
        <!-- Buscador Rápido de Reservas -->
        <div class="relative max-w-md">
          <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-marketing">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            v-model="busqueda"
            placeholder="Buscar por servicio, estilista o #ID..."
            class="w-full pl-10 pr-10 py-2.5 bg-surface-marketing/80 border border-border-marketing/80 focus:border-accent rounded-xl text-sm text-ink-marketing placeholder-muted-marketing/70 focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all"
            data-testid="input-busqueda-reservas"
          />
          <button
            v-if="busqueda"
            @click="busqueda = ''"
            type="button"
            class="absolute inset-y-0 right-0 pr-3.5 flex items-center text-muted-marketing hover:text-ink-marketing transition-colors cursor-pointer"
            data-testid="btn-limpiar-busqueda"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Navegación de Pestañas (Tabs) -->
        <div class="flex items-center gap-2 border-b border-border-marketing/60 pb-px">
          <button
            @click="tabActiva = 'proximas'"
            class="flex items-center gap-2.5 px-5 py-3 font-semibold text-sm transition-all border-b-2 -mb-px cursor-pointer"
            :class="[
              tabActiva === 'proximas'
                ? 'border-accent text-accent'
                : 'border-transparent text-muted-marketing hover:text-ink-marketing'
            ]"
            data-testid="tab-proximas"
          >
            <span>Próximas Citas</span>
            <span
              class="px-2 py-0.5 rounded-full text-xs font-bold"
              :class="[
                tabActiva === 'proximas'
                  ? 'bg-accent/20 text-accent'
                  : 'bg-surface-marketing text-muted-marketing'
              ]"
              data-testid="contador-proximas"
            >
              {{ reservas.proximas.length }}
            </span>
          </button>

          <button
            @click="tabActiva = 'historial'"
            class="flex items-center gap-2.5 px-5 py-3 font-semibold text-sm transition-all border-b-2 -mb-px cursor-pointer"
            :class="[
              tabActiva === 'historial'
                ? 'border-accent text-accent'
                : 'border-transparent text-muted-marketing hover:text-ink-marketing'
            ]"
            data-testid="tab-historial"
          >
            <span>Historial de Citas</span>
            <span
              class="px-2 py-0.5 rounded-full text-xs font-bold"
              :class="[
                tabActiva === 'historial'
                  ? 'bg-accent/20 text-accent'
                  : 'bg-surface-marketing text-muted-marketing'
              ]"
              data-testid="contador-historial"
            >
              {{ reservas.historial.length }}
            </span>
          </button>
        </div>

        <!-- ======================================================== -->
        <!-- TAB 1: PRÓXIMAS CITAS -->
        <!-- ======================================================== -->
        <div v-if="tabActiva === 'proximas'" class="space-y-4" data-testid="lista-proximas">
          <!-- Estado Vacío Próximas (Sin reservas en absoluto) -->
          <div
            v-if="reservas.proximas.length === 0"
            class="bg-surface-marketing/40 border border-border-marketing/60 rounded-2xl p-10 text-center space-y-4 max-w-lg mx-auto my-8"
            data-testid="vacio-proximas"
          >
            <div class="w-14 h-14 rounded-full bg-accent/10 border border-accent/30 text-accent mx-auto flex items-center justify-center">
              <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h3 class="font-display text-2xl text-ink-marketing tracking-wider uppercase font-bold">
                No tienes citas programadas
              </h3>
              <p class="text-sm text-muted-marketing mt-1">
                ¿Listo para un nuevo estilo? Reserva tu próxima cita con nuestros mejores estilistas.
              </p>
            </div>
            <router-link
              :to="tenantStore.tenantPath('/reservar')"
              class="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground font-semibold px-6 py-2.5 rounded-xl text-sm transition-colors cursor-pointer"
            >
              <span>Reservar Ahora</span>
            </router-link>
          </div>

          <!-- Estado Sin Resultados de Búsqueda -->
          <div
            v-else-if="proximasFiltradas.length === 0"
            class="bg-surface-marketing/30 border border-border-marketing/60 rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto my-6"
            data-testid="sin-resultados-proximas"
          >
            <p class="text-sm text-muted-marketing">
              No se encontraron próximas citas para "<span class="text-ink-marketing font-semibold">{{ busqueda }}</span>"
            </p>
            <button
              @click="busqueda = ''"
              type="button"
              class="text-xs text-accent hover:underline font-semibold cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          </div>

          <!-- Tarjetas de Próximas Citas -->
          <div
            v-for="reserva in proximasFiltradas"
            :key="reserva.id"
            class="bg-surface-marketing border border-border-marketing/80 hover:border-accent/40 rounded-2xl p-6 transition-all duration-200 shadow-md flex flex-col justify-between gap-5 relative overflow-hidden"
            :data-testid="`tarjeta-reserva-${reserva.id}`"
          >
            <!-- Borde superior distintivo -->
            <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-accent to-emerald-400"></div>

            <!-- Cabecera de la Tarjeta -->
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-border-marketing/60 pb-4">
              <div>
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Servicio</span>
                <h3 class="font-bold text-xl text-ink-marketing mt-0.5" data-testid="reserva-servicio-nombre">
                  {{ reserva.servicio.nombre }}
                </h3>
                <p class="text-xs text-muted-marketing flex items-center gap-1 mt-1">
                  <svg class="w-3.5 h-3.5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Duración: {{ reserva.duracionSnapshotMinutos }} minutos
                </p>
              </div>

              <!-- Badge de Estado de la Reserva (T-049) -->
              <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                <span
                  v-if="reserva.reprogramadaAt"
                  class="px-2.5 py-1 rounded-full text-xs font-semibold bg-accent/15 text-accent border border-accent/30 flex items-center gap-1 shadow-sm"
                  :data-testid="`badge-reprogramada-${reserva.id}`"
                >
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>Reprogramada</span>
                </span>
                <ReservaEstadoBadge :estado="reserva.estado" />
              </div>
            </div>

            <!-- Cuerpo de la Tarjeta (Estilista, Fecha y Pago) -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
              <!-- Estilista -->
              <div class="space-y-1">
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Estilista</span>
                <div class="flex items-center gap-3 pt-1">
                  <img
                    v-if="reserva.peluquero.fotoUrl"
                    :src="reserva.peluquero.fotoUrl"
                    :alt="reserva.peluquero.nombre"
                    class="w-10 h-10 rounded-full object-cover border border-border-marketing"
                  />
                  <div
                    v-else
                    class="w-10 h-10 rounded-full bg-accent/15 border border-accent/30 text-accent font-bold flex items-center justify-center text-sm shrink-0"
                  >
                    {{ reserva.peluquero.nombre.charAt(0) }}
                  </div>
                  <div>
                    <p class="font-semibold text-ink-marketing" data-testid="reserva-peluquero-nombre">
                      {{ reserva.peluquero.nombre }}
                    </p>
                    <p class="text-xs text-muted-marketing">
                      {{ reserva.peluquero.especialidad }}
                    </p>
                  </div>
                </div>
              </div>

              <!-- Fecha y Rango Horario -->
              <div class="space-y-1">
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Fecha y Horario</span>
                <p class="font-bold text-accent text-base pt-1" data-testid="reserva-fecha">
                  {{ formatearFecha(reserva.fechaHoraInicio) }}
                </p>
                <p class="text-xs text-ink-marketing font-medium" data-testid="reserva-horario">
                  {{ formatearHora(reserva.fechaHoraInicio) }} - {{ formatearHora(reserva.fechaHoraFin) }}
                </p>
              </div>

              <!-- Desglose de Pago / Abono -->
              <div class="space-y-1">
                <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Detalle de Pago</span>
                <div class="pt-1 space-y-1">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-muted-marketing">Precio Total:</span>
                    <span class="font-bold text-ink-marketing">S/ {{ Number(reserva.precioSnapshot).toFixed(2) }}</span>
                  </div>

                  <div v-if="reserva.pago" class="flex items-center justify-between text-xs">
                    <span class="text-emerald-400 font-medium">Abono Pagado:</span>
                    <span class="font-bold text-emerald-400" data-testid="reserva-abono">
                      S/ {{ Number(reserva.pago.montoAbono).toFixed(2) }}
                    </span>
                  </div>

                  <div
                    v-if="reserva.pago && Number(reserva.pago.saldoPendiente) > 0"
                    class="flex items-center justify-between text-xs pt-1 border-t border-border-marketing/40"
                    data-testid="reserva-saldo-pendiente"
                  >
                    <span class="text-accent font-medium">Saldo en local:</span>
                    <span class="font-bold text-accent">S/ {{ Number(reserva.pago.saldoPendiente).toFixed(2) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Footer de la Tarjeta con Botones de Acción (ui.md §4.3) -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border-marketing/50">
              <!-- Acciones según plazo de 2 horas (RN-05) -->
              <div v-if="reserva.estado === 'CONFIRMADA'">
                <!-- Si faltan >= 2 horas: Botones activos -->
                <div v-if="puedeModificar(reserva.fechaHoraInicio)" class="flex items-center gap-2">
                  <button
                    v-if="(reserva.contadorReprogramaciones ?? 0) < 1"
                    type="button"
                    @click="abrirModalReprogramar(reserva)"
                    class="inline-flex items-center gap-1.5 text-xs font-semibold text-accent border border-accent/40 hover:bg-accent/10 transition-colors py-1.5 px-3 rounded-lg cursor-pointer"
                    :data-testid="`btn-reprogramar-${reserva.id}`"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <span>Reprogramar</span>
                  </button>

                  <button
                    type="button"
                    @click="abrirModalCancelar(reserva)"
                    class="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300 border border-rose-500/40 hover:bg-rose-500/15 transition-colors py-1.5 px-3 rounded-lg cursor-pointer"
                    :data-testid="`btn-cancelar-${reserva.id}`"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>Cancelar Cita</span>
                  </button>
                </div>

                <!-- Si faltan < 2 horas: Mensaje de contacto (ui.md §4.3) -->
                <p v-else class="text-xs text-muted-marketing flex items-center gap-1.5" :data-testid="`aviso-plazo-${reserva.id}`">
                  <svg class="w-4 h-4 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span>Para cambios de último momento, contáctanos al local.</span>
                </p>
              </div>

              <!-- Si no es confirmada, espacio reservado -->
              <div v-else></div>

              <!-- Enlace a Detalle -->
              <router-link
                :to="`/reservas/${reserva.id}`"
                class="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:text-accent/80 transition-colors py-1 px-2.5 rounded-lg hover:bg-accent/10 cursor-pointer self-end sm:self-auto"
                :data-testid="`btn-detalle-${reserva.id}`"
              >
                <span>Ver Detalle y Comprobante</span>
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                </svg>
              </router-link>
            </div>
          </div>
        </div>

        <!-- ======================================================== -->
        <!-- TAB 2: HISTORIAL DE CITAS -->
        <!-- ======================================================== -->
        <div v-else-if="tabActiva === 'historial'" class="space-y-4" data-testid="lista-historial">
          <!-- Filtros Rápidos de Estado dentro de Historial -->
          <div class="flex flex-wrap items-center gap-2 pb-2">
            <button
              type="button"
              @click="filtroHistorial = 'TODOS'"
              class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border"
              :class="[
                filtroHistorial === 'TODOS'
                  ? 'bg-accent/15 border-accent text-accent'
                  : 'bg-surface-marketing/50 border-border-marketing text-muted-marketing hover:text-ink-marketing'
              ]"
              data-testid="filtro-historial-todos"
            >
              Todos ({{ reservas.historial.length }})
            </button>
            <button
              type="button"
              @click="filtroHistorial = 'COMPLETADAS'"
              class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border"
              :class="[
                filtroHistorial === 'COMPLETADAS'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-surface-marketing/50 border-border-marketing text-muted-marketing hover:text-ink-marketing'
              ]"
              data-testid="filtro-historial-completadas"
            >
              Completadas
            </button>
            <button
              type="button"
              @click="filtroHistorial = 'CANCELADAS'"
              class="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border"
              :class="[
                filtroHistorial === 'CANCELADAS'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-surface-marketing/50 border-border-marketing text-muted-marketing hover:text-ink-marketing'
              ]"
              data-testid="filtro-historial-canceladas"
            >
              Canceladas
            </button>
          </div>

          <!-- Estado Vacío Historial -->
          <div
            v-if="reservas.historial.length === 0"
            class="bg-surface-marketing/40 border border-border-marketing/60 rounded-2xl p-10 text-center space-y-3 max-w-lg mx-auto my-8"
            data-testid="vacio-historial"
          >
            <div class="w-14 h-14 rounded-full bg-surface-marketing border border-border-marketing text-muted-marketing mx-auto flex items-center justify-center">
              <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 class="font-display text-2xl text-ink-marketing tracking-wider uppercase font-bold">
              Sin citas en el historial
            </h3>
            <p class="text-sm text-muted-marketing">
              Las citas completadas, canceladas o pasadas aparecerán en esta sección.
            </p>
          </div>

          <!-- Estado Sin Resultados de Filtro o Búsqueda en Historial -->
          <div
            v-else-if="historialFiltradas.length === 0"
            class="bg-surface-marketing/30 border border-border-marketing/60 rounded-2xl p-8 text-center space-y-3 max-w-md mx-auto my-6"
            data-testid="sin-resultados-historial"
          >
            <p class="text-sm text-muted-marketing">
              No se encontraron citas en el historial con el filtro seleccionado
              <span v-if="busqueda"> o para "<strong class="text-ink-marketing">{{ busqueda }}</strong>"</span>.
            </p>
            <button
              @click="busqueda = ''; filtroHistorial = 'TODOS'"
              type="button"
              class="text-xs text-accent hover:underline font-semibold cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>

          <!-- Tarjetas del Historial -->
          <div
            v-for="reserva in historialFiltradas"
            :key="reserva.id"
            class="bg-surface-marketing/80 border border-border-marketing rounded-2xl p-6 space-y-4 transition-colors"
            :data-testid="`tarjeta-historial-${reserva.id}`"
          >
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-marketing/50 pb-3">
              <div>
                <h4 class="font-bold text-lg text-ink-marketing">{{ reserva.servicio.nombre }}</h4>
                <p class="text-xs text-muted-marketing">Estilista: {{ reserva.peluquero.nombre }}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <!-- Motivo específico si la reserva está cancelada -->
                <span
                  v-if="reserva.estado === 'CANCELADA' && reserva.pago?.estado === 'ANULADO'"
                  class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1"
                  :data-testid="`tag-anulado-${reserva.id}`"
                >
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Anulado S/ {{ Number(reserva.pago.montoAbono).toFixed(2) }}</span>
                </span>
                <span
                  v-else-if="reserva.estado === 'CANCELADA' && reserva.pago?.estado === 'REEMBOLSADO'"
                  class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1"
                  :data-testid="`tag-reembolsado-${reserva.id}`"
                >
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Reembolso S/ {{ Number(reserva.pago.montoAbono).toFixed(2) }}</span>
                </span>
                <span
                  v-else-if="reserva.estado === 'CANCELADA' && (!reserva.pago || reserva.pago.estado === 'PENDIENTE')"
                  class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-500/15 text-zinc-400 border border-zinc-500/30"
                  :data-testid="`tag-expirada-${reserva.id}`"
                >
                  Expirada por falta de pago
                </span>
                <span
                  v-else-if="reserva.estado === 'COMPLETADA' || (reserva.estado === 'CONFIRMADA' && esPasada(reserva.fechaHoraInicio))"
                  class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                >
                  ✓ Servicio Realizado
                </span>

                <ReservaEstadoBadge :estado="reserva.estado" />
              </div>
            </div>

            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-muted-marketing">
              <div class="flex items-center gap-2">
                <svg class="w-4 h-4 text-accent shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>{{ formatearFecha(reserva.fechaHoraInicio) }} a las {{ formatearHora(reserva.fechaHoraInicio) }}</span>
              </div>

              <div class="flex flex-wrap items-center gap-3 sm:gap-4">
                <span class="text-ink-marketing font-semibold">Total: S/ {{ Number(reserva.precioSnapshot).toFixed(2) }}</span>

                <button
                  type="button"
                  @click="repetirReserva(reserva.servicioId)"
                  class="inline-flex items-center gap-1 text-accent hover:underline font-semibold cursor-pointer"
                  :data-testid="`btn-repetir-${reserva.id}`"
                >
                  <span>Volver a Reservar</span>
                </button>

                <router-link
                  :to="`/reservas/${reserva.id}`"
                  class="text-accent hover:text-accent/80 font-semibold"
                  :data-testid="`btn-detalle-historial-${reserva.id}`"
                >
                  Ver Detalle →
                </router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- Modales de Acción (T-051 y T-052) -->
    <ModalCancelarReserva
      v-if="reservaParaCancelar"
      :abierto="modalCancelarAbierto"
      :reserva-id="reservaParaCancelar.id"
      :servicio-nombre="reservaParaCancelar.servicio.nombre"
      :peluquero-nombre="reservaParaCancelar.peluquero.nombre"
      :fecha-hora-formateada="`${formatearFecha(reservaParaCancelar.fechaHoraInicio)} a las ${formatearHora(reservaParaCancelar.fechaHoraInicio)}`"
      :monto-abono="reservaParaCancelar.pago?.montoAbono || 0"
      :pago-aprobado="reservaParaCancelar.pago?.estado === 'APROBADO'"
      @cerrar="modalCancelarAbierto = false"
      @confirmada="onReservaCancelada"
    />

    <ModalReprogramarReserva
      v-if="reservaParaReprogramar"
      :abierto="modalReprogramarAbierto"
      :reserva-id="reservaParaReprogramar.id"
      :servicio-id="reservaParaReprogramar.servicioId"
      :peluquero-id="reservaParaReprogramar.peluqueroId"
      :servicio-nombre="reservaParaReprogramar.servicio.nombre"
      :peluquero-nombre="reservaParaReprogramar.peluquero.nombre"
      :fecha-hora-actual-formateada="`${formatearFecha(reservaParaReprogramar.fechaHoraInicio)} a las ${formatearHora(reservaParaReprogramar.fechaHoraInicio)}`"
      @cerrar="modalReprogramarAbierto = false"
      @reprogramada="onReservaReprogramada"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useReservaWizardStore } from '../stores/reservaWizard';
import { useTenantStore } from '../stores/tenant';
import AppHeader from '../components/AppHeader.vue';
import ReservaEstadoBadge from '../components/ReservaEstadoBadge.vue';
import ModalCancelarReserva from '../components/ModalCancelarReserva.vue';
import ModalReprogramarReserva from '../components/ModalReprogramarReserva.vue';

export interface ReservaItem {
  id: string;
  clienteId: string;
  peluqueroId: string;
  servicioId: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  estado: string;
  precioSnapshot: string;
  duracionSnapshotMinutos: number;
  reprogramadaAt?: string | null;
  contadorReprogramaciones?: number;
  servicio: {
    id: string;
    nombre: string;
    duracionMinutos: number;
  };
  peluquero: {
    id: string;
    nombre: string;
    especialidad?: string;
    fotoUrl?: string;
  };
  pago?: {
    id: string;
    estado: string;
    montoAbono: string;
    saldoPendiente: string;
    medioPago: string;
    culqiChargeId?: string | null;
  } | null;
}

export interface MisReservasData {
  proximas: ReservaItem[];
  historial: ReservaItem[];
}

const router = useRouter();
const wizardStore = useReservaWizardStore();
const tenantStore = useTenantStore();

const tabActiva = ref<'proximas' | 'historial'>('proximas');
const busqueda = ref('');
const filtroHistorial = ref<'TODOS' | 'COMPLETADAS' | 'CANCELADAS'>('TODOS');

const cargando = ref(true);
const error = ref(false);
const reservas = ref<MisReservasData>({
  proximas: [],
  historial: [],
});

const repetirReserva = (servicioId?: string) => {
  wizardStore.reiniciar();
  if (servicioId) {
    router.push({ path: '/reservar', query: { servicioId } });
  } else {
    router.push(tenantStore.tenantPath('/reservar'));
  }
};

const esPasada = (fechaHoraInicio: string): boolean => {
  if (!fechaHoraInicio) return false;
  return new Date(fechaHoraInicio).getTime() < Date.now();
};

const proximasFiltradas = computed(() => {
  if (!busqueda.value.trim()) {
    return reservas.value.proximas;
  }
  const q = busqueda.value.toLowerCase().trim();
  return reservas.value.proximas.filter((r) => {
    const idMatch = r.id.toLowerCase().includes(q);
    const servMatch = r.servicio?.nombre?.toLowerCase().includes(q);
    const pelMatch = r.peluquero?.nombre?.toLowerCase().includes(q);
    return idMatch || servMatch || pelMatch;
  });
});

const historialFiltradas = computed(() => {
  let lista = reservas.value.historial;

  if (filtroHistorial.value === 'COMPLETADAS') {
    lista = lista.filter((r) => r.estado === 'COMPLETADA' || (r.estado === 'CONFIRMADA' && esPasada(r.fechaHoraInicio)));
  } else if (filtroHistorial.value === 'CANCELADAS') {
    lista = lista.filter((r) => r.estado === 'CANCELADA');
  }

  if (!busqueda.value.trim()) {
    return lista;
  }

  const q = busqueda.value.toLowerCase().trim();
  return lista.filter((r) => {
    const idMatch = r.id.toLowerCase().includes(q);
    const servMatch = r.servicio?.nombre?.toLowerCase().includes(q);
    const pelMatch = r.peluquero?.nombre?.toLowerCase().includes(q);
    return idMatch || servMatch || pelMatch;
  });
});

// Estado para Modales y Notificaciones
const modalCancelarAbierto = ref(false);
const reservaParaCancelar = ref<ReservaItem | null>(null);

const modalReprogramarAbierto = ref(false);
const reservaParaReprogramar = ref<ReservaItem | null>(null);

const toastMensaje = ref<string | null>(null);
let toastTimer: any = null;

const mostrarToast = (mensaje: string) => {
  toastMensaje.value = mensaje;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMensaje.value = null;
  }, 5000);
};

const puedeModificar = (fechaHoraInicio: string): boolean => {
  if (!fechaHoraInicio) return false;
  const inicioMs = new Date(fechaHoraInicio).getTime();
  const ahoraMs = Date.now();
  const dosHorasMs = 2 * 60 * 60 * 1000;
  return (inicioMs - ahoraMs) >= dosHorasMs;
};

const abrirModalCancelar = (reserva: ReservaItem) => {
  reservaParaCancelar.value = reserva;
  modalCancelarAbierto.value = true;
};

const abrirModalReprogramar = (reserva: ReservaItem) => {
  reservaParaReprogramar.value = reserva;
  modalReprogramarAbierto.value = true;
};

const onReservaCancelada = () => {
  const monto = reservaParaCancelar.value?.pago?.montoAbono;
  if (monto && Number(monto) > 0) {
    mostrarToast(`Cita cancelada con éxito. Se reembolsaron S/ ${Number(monto).toFixed(2)} directamente a tu tarjeta.`);
  } else {
    mostrarToast('Cita cancelada con éxito.');
  }
  modalCancelarAbierto.value = false;
  cargarReservas();
};

const onReservaReprogramada = () => {
  modalReprogramarAbierto.value = false;
  mostrarToast('Cita reprogramada con éxito.');
  cargarReservas();
};

const cargarReservas = async () => {
  try {
    cargando.value = true;
    error.value = false;
    const res = await fetch('/api/reservas/mias');
    if (!res.ok) {
      throw new Error('Error al obtener mis reservas');
    }
    const data: MisReservasData = await res.json();
    reservas.value = {
      proximas: data.proximas || [],
      historial: data.historial || [],
    };
  } catch (err) {
    error.value = true;
  } finally {
    cargando.value = false;
  }
};

const formatearFecha = (isoString: string): string => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;

  return d.toLocaleDateString('es-PE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatearHora = (isoString: string): string => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';

  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

onMounted(() => {
  cargarReservas();
});
</script>
