<template>
  <div class="min-h-screen bg-bg-marketing text-ink-marketing font-sans flex flex-col selection:bg-accent selection:text-bg-marketing">
    <!-- Header Unificado -->
    <AppHeader />

    <main class="flex-1 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full pb-24 md:pb-12">
      <!-- Indicador de Progreso del Wizard (ui.md §4.2) - Visible en pasos 1 al 4 -->
      <div v-if="wizardStore.pasoActual <= 4" class="mb-10">
        <div class="flex items-center justify-between max-w-3xl mx-auto relative">
          <!-- Línea de conexión de fondo -->
          <div class="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-surface-marketing/80 -z-0 rounded-full"></div>
          <!-- Línea de conexión activa -->
          <div
            class="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-accent transition-all duration-500 -z-0 rounded-full"
            :style="{ width: `${((wizardStore.pasoActual - 1) / 3) * 100}%` }"
          ></div>

          <!-- Pasos -->
          <div
            v-for="paso in pasos"
            :key="paso.numero"
            class="relative z-10 flex flex-col items-center cursor-pointer group"
            @click="irAPaso(paso.numero)"
          >
            <div
              class="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 border-2"
              :class="[
                wizardStore.pasoActual === paso.numero
                  ? 'bg-accent text-bg-marketing border-accent ring-4 ring-accent/20 scale-110'
                  : wizardStore.pasoActual > paso.numero
                  ? 'bg-accent/20 text-accent border-accent'
                  : 'bg-surface-marketing text-muted-marketing border-border-marketing group-hover:border-border-marketing/80'
              ]"
            >
              <svg
                v-if="wizardStore.pasoActual > paso.numero"
                class="w-5 h-5 text-accent"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
              </svg>
              <span v-else>{{ paso.numero }}</span>
            </div>
            <span
              class="mt-2 text-xs sm:text-sm font-semibold tracking-wide transition-colors"
              :class="[
                wizardStore.pasoActual === paso.numero
                  ? 'text-accent font-bold'
                  : wizardStore.pasoActual > paso.numero
                  ? 'text-ink-marketing'
                  : 'text-muted-marketing'
              ]"
            >
              {{ paso.titulo }}
            </span>
          </div>
        </div>
      </div>

      <!-- ======================================================== -->
      <!-- PASO 1: ELEGIR SERVICIO -->
      <!-- ======================================================== -->
      <section v-if="wizardStore.pasoActual === 1" class="space-y-6">
        <div class="text-center max-w-2xl mx-auto mb-8">
          <h1 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold mb-3">
            1. ELIGE TU SERVICIO
          </h1>
          <p class="text-muted-marketing text-sm sm:text-base">
            Selecciona el corte, afeitado o tratamiento que deseas reservar.
          </p>
        </div>

        <!-- Estado de Carga -->
        <div v-if="cargandoServicios" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div v-for="i in 6" :key="i" class="bg-surface-marketing/50 border border-border-marketing rounded-xl p-6 animate-pulse h-40"></div>
        </div>

        <!-- Error al Cargar Servicios -->
        <div v-else-if="errorServicios" class="text-center py-12 bg-surface-marketing/30 border border-border-marketing rounded-xl">
          <p class="text-muted-marketing text-base mb-4">No se pudieron cargar los servicios.</p>
          <button
            @click="cargarServicios"
            class="bg-primary hover:bg-primary-hover text-primary-foreground font-semibold px-6 py-2.5 rounded-md text-sm transition-colors"
          >
            Reintentar
          </button>
        </div>

        <!-- Lista de Servicios -->
        <div v-else-if="servicios.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div
            v-for="servicio in servicios"
            :key="servicio.id"
            @click="wizardStore.seleccionarServicio(servicio)"
            class="bg-surface-marketing border rounded-xl p-6 cursor-pointer transition-all duration-200 hover:scale-[1.02] flex flex-col justify-between relative group"
            :class="[
              wizardStore.servicioId === servicio.id
                ? 'border-accent ring-2 ring-accent/30 shadow-lg shadow-accent/10'
                : 'border-border-marketing hover:border-accent/40'
            ]"
          >
            <!-- Badge de Seleccionado -->
            <div
              v-if="wizardStore.servicioId === servicio.id"
              class="absolute top-4 right-4 bg-accent text-bg-marketing rounded-full p-1 shadow"
            >
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </div>

            <div>
              <h3 class="font-display text-2xl text-ink-marketing tracking-wider uppercase font-bold group-hover:text-accent transition-colors">
                {{ servicio.nombre }}
              </h3>
              <p v-if="servicio.descripcion" class="text-muted-marketing text-xs sm:text-sm mt-2 line-clamp-2 leading-relaxed">
                {{ servicio.descripcion }}
              </p>
            </div>

            <div class="mt-6 pt-4 border-t border-border-marketing/60 flex items-center justify-between">
              <span class="text-xs font-semibold text-muted-marketing flex items-center gap-1.5">
                <svg class="w-4 h-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {{ servicio.duracionMinutos }} min
              </span>
              <span class="text-lg font-bold text-accent">
                S/ {{ Number(servicio.precio).toFixed(2) }}
              </span>
            </div>
          </div>
        </div>

        <!-- Botón de Acción Siguiente -->
        <div class="mt-8 flex justify-end">
          <button
            @click="wizardStore.avanzarPaso()"
            :disabled="!wizardStore.puedeAvanzarPaso1"
            class="min-h-[44px] flex items-center gap-2 font-semibold px-8 py-3 rounded-lg text-sm transition-all duration-200"
            :class="[
              wizardStore.puedeAvanzarPaso1
                ? 'bg-primary hover:bg-primary-hover text-primary-foreground shadow-lg shadow-primary/20 cursor-pointer'
                : 'bg-surface-marketing/50 text-muted-marketing/50 border border-border-marketing cursor-not-allowed'
            ]"
          >
            <span>Continuar a Estilista</span>
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </section>

      <!-- ======================================================== -->
      <!-- PASO 2: ELEGIR PELUQUERO -->
      <!-- ======================================================== -->
      <section v-else-if="wizardStore.pasoActual === 2" class="space-y-6">
        <div class="text-center max-w-2xl mx-auto mb-8">
          <h1 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold mb-3">
            2. ELIGE A TU ESTILISTA
          </h1>
          <p class="text-muted-marketing text-sm sm:text-base">
            Elige un profesional específico o la opción "Cualquiera disponible" para mayor flexibilidad de horarios.
          </p>
        </div>

        <!-- Resumen del Servicio Seleccionado -->
        <div
          v-if="wizardStore.servicioSeleccionado"
          class="bg-surface-marketing/60 border border-border-marketing rounded-xl p-4 flex items-center justify-between max-w-2xl mx-auto"
        >
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-lg bg-accent/10 border border-accent/30 flex items-center justify-center text-accent">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />
              </svg>
            </div>
            <div>
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Servicio elegido</p>
              <h4 class="font-bold text-ink-marketing text-sm sm:text-base">{{ wizardStore.servicioSeleccionado.nombre }}</h4>
            </div>
          </div>
          <div class="text-right">
            <p class="text-sm font-bold text-accent">S/ {{ Number(wizardStore.servicioSeleccionado.precio).toFixed(2) }}</p>
            <p class="text-xs text-muted-marketing">{{ wizardStore.servicioSeleccionado.duracionMinutos }} min</p>
          </div>
        </div>

        <!-- Estado de Carga Peluqueros -->
        <div v-if="cargandoPeluqueros" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
          <div v-for="i in 4" :key="i" class="bg-surface-marketing/50 border border-border-marketing rounded-xl p-6 animate-pulse h-48"></div>
        </div>

        <!-- Error al Cargar Peluqueros -->
        <div v-else-if="errorPeluqueros" class="text-center py-12 bg-surface-marketing/30 border border-border-marketing rounded-xl">
          <p class="text-muted-marketing text-base mb-4">No se pudieron cargar los peluqueros.</p>
          <button
            @click="cargarPeluqueros"
            class="bg-primary hover:bg-primary-hover text-primary-foreground font-semibold px-6 py-2.5 rounded-md text-sm transition-colors"
          >
            Reintentar
          </button>
        </div>

        <!-- Grid de Peluqueros (Incluyendo "Cualquiera Disponible") -->
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
          <!-- Tarjeta 1: CUALQUIERA DISPONIBLE (Explícita) -->
          <div
            @click="wizardStore.seleccionarPeluquero(null)"
            class="bg-surface-marketing border rounded-xl p-6 cursor-pointer transition-all duration-200 hover:scale-[1.02] flex flex-col justify-between relative group"
            :class="[
              wizardStore.esPeluqueroCualquiera
                ? 'border-accent ring-2 ring-accent/30 shadow-lg shadow-accent/10'
                : 'border-border-marketing hover:border-accent/40'
            ]"
          >
            <!-- Badge de Seleccionado -->
            <div
              v-if="wizardStore.esPeluqueroCualquiera"
              class="absolute top-4 right-4 bg-accent text-bg-marketing rounded-full p-1 shadow"
            >
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </div>

            <div class="flex items-center gap-4">
              <div class="w-14 h-14 rounded-full bg-accent/20 border-2 border-accent/40 flex items-center justify-center text-accent text-xl font-bold shadow-inner">
                <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div>
                <h3 class="font-display text-xl text-ink-marketing tracking-wider uppercase font-bold group-hover:text-accent transition-colors">
                  Cualquiera disponible
                </h3>
                <span class="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded bg-accent/15 text-accent border border-accent/30">
                  Más opciones de horario
                </span>
              </div>
            </div>

            <p class="text-muted-marketing text-xs sm:text-sm mt-4 leading-relaxed">
              Te asignaremos automáticamente al estilista con horario libre para la hora que prefieras.
            </p>
          </div>

          <!-- Tarjetas de Peluqueros Específicos -->
          <div
            v-for="peluquero in peluqueros"
            :key="peluquero.id"
            @click="wizardStore.seleccionarPeluquero({
              id: peluquero.id,
              nombre: peluquero.nombre,
              especialidad: peluquero.especialidad || peluquero.perfil?.especialidad || 'Estilista Profesional',
              fotoUrl: peluquero.foto_url || peluquero.perfil?.fotoUrl || undefined
            })"
            class="bg-surface-marketing border rounded-xl p-6 cursor-pointer transition-all duration-200 hover:scale-[1.02] flex flex-col justify-between relative group"
            :class="[
              wizardStore.peluqueroId === peluquero.id
                ? 'border-accent ring-2 ring-accent/30 shadow-lg shadow-accent/10'
                : 'border-border-marketing hover:border-accent/40'
            ]"
          >
            <!-- Badge de Seleccionado -->
            <div
              v-if="wizardStore.peluqueroId === peluquero.id"
              class="absolute top-4 right-4 bg-accent text-bg-marketing rounded-full p-1 shadow"
            >
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </div>

            <div class="flex items-center gap-4">
              <img
                v-if="peluquero.foto_url || peluquero.perfil?.fotoUrl"
                :src="peluquero.foto_url || peluquero.perfil?.fotoUrl"
                :alt="peluquero.nombre"
                class="w-14 h-14 rounded-full object-cover border-2 border-border-marketing group-hover:border-accent/60 transition-colors"
              />
              <div
                v-else
                class="w-14 h-14 rounded-full bg-surface-marketing/90 border-2 border-border-marketing flex items-center justify-center text-accent font-bold text-lg"
              >
                {{ peluquero.nombre.charAt(0) }}
              </div>

              <div>
                <h3 class="font-display text-xl text-ink-marketing tracking-wider uppercase font-bold group-hover:text-accent transition-colors">
                  {{ peluquero.nombre }}
                </h3>
                <p class="text-xs text-muted-marketing font-medium">
                  {{ peluquero.especialidad || peluquero.perfil?.especialidad || 'Estilista Profesional' }}
                </p>
              </div>
            </div>

            <p v-if="peluquero.bio || peluquero.perfil?.bio" class="text-muted-marketing text-xs mt-4 line-clamp-2 leading-relaxed">
              {{ peluquero.bio || peluquero.perfil?.bio }}
            </p>
            <p v-else class="text-muted-marketing/60 text-xs mt-4 italic">
              Especialista en cortes modernos y estilo clásico.
            </p>
          </div>
        </div>

        <!-- Botones de Navegación -->
        <div class="mt-8 flex items-center justify-between pt-4 border-t border-border-marketing/60">
          <button
            @click="wizardStore.retrocederPaso()"
            class="min-h-[44px] flex items-center gap-2 font-semibold px-6 py-2.5 rounded-lg text-sm bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing transition-colors"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Volver a Servicios</span>
          </button>

          <button
            @click="wizardStore.avanzarPaso()"
            :disabled="!wizardStore.puedeAvanzarPaso2"
            class="min-h-[44px] flex items-center gap-2 font-semibold px-8 py-3 rounded-lg text-sm transition-all duration-200"
            :class="[
              wizardStore.puedeAvanzarPaso2
                ? 'bg-primary hover:bg-primary-hover text-primary-foreground shadow-lg shadow-primary/20 cursor-pointer'
                : 'bg-surface-marketing/50 text-muted-marketing/50 border border-border-marketing cursor-not-allowed'
            ]"
          >
            <span>Continuar a Fecha y Hora</span>
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </section>

      <!-- ======================================================== -->
      <!-- PASO 3: FECHA Y HORA (T-038 Integración Calendario) -->
      <!-- ======================================================== -->
      <section v-else-if="wizardStore.pasoActual === 3" class="space-y-6">
        <div class="text-center max-w-2xl mx-auto mb-8">
          <h1 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold mb-3">
            3. SELECCIONA FECHA Y HORA
          </h1>
          <p class="text-muted-marketing text-sm sm:text-base">
            Elige el día y bloque de horario disponible para tu cita.
          </p>
        </div>

        <!-- Error de conflicto / horario ocupado (T-040) -->
        <div
          v-if="errorCreacionReserva"
          class="bg-amber-500/15 border border-amber-500/40 text-amber-200 rounded-xl p-4 text-center max-w-2xl mx-auto text-sm animate-fade-in flex items-center justify-center gap-2.5"
          data-testid="error-horario-ocupado"
        >
          <svg class="w-5 h-5 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span class="font-medium">{{ errorCreacionReserva }}</span>
        </div>

        <!-- Ficha Resumen de Selección Previa -->
        <div
          class="bg-surface-marketing/60 border border-border-marketing rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-3xl mx-auto"
        >
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-lg bg-accent/10 border border-accent/30 flex items-center justify-center text-accent">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />
              </svg>
            </div>
            <div>
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Servicio</p>
              <h4 class="font-bold text-ink-marketing text-sm sm:text-base">{{ wizardStore.servicioSeleccionado?.nombre }}</h4>
              <p class="text-xs text-accent font-semibold">
                S/ {{ Number(wizardStore.servicioSeleccionado?.precio || 0).toFixed(2) }} ({{ wizardStore.servicioSeleccionado?.duracionMinutos }} min)
              </p>
            </div>
          </div>

          <div class="flex items-center gap-3 sm:border-l sm:border-border-marketing/60 sm:pl-6">
            <div class="w-10 h-10 rounded-lg bg-accent/10 border border-accent/30 flex items-center justify-center text-accent">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div>
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Estilista</p>
              <h4 class="font-bold text-ink-marketing text-sm sm:text-base">{{ wizardStore.peluqueroSeleccionado?.nombre }}</h4>
              <p class="text-xs text-muted-marketing">{{ wizardStore.esPeluqueroCualquiera ? 'Cualquiera disponible' : wizardStore.peluqueroSeleccionado?.especialidad }}</p>
            </div>
          </div>
        </div>

        <!-- Componente CalendarioDisponibilidad -->
        <div class="mt-6">
          <CalendarioDisponibilidad
            :servicio-id="wizardStore.servicioId!"
            :peluquero-id="wizardStore.peluqueroId"
            :bloque-seleccionado="wizardStore.bloqueSeleccionado ? { horaInicio: wizardStore.bloqueSeleccionado.horaInicio, horaFin: wizardStore.bloqueSeleccionado.horaFin } : null"
            @select-slot="onSlotSeleccionado"
          />
        </div>

        <!-- Indicador de Horario Seleccionado -->
        <div
          v-if="wizardStore.bloqueSeleccionado"
          class="bg-accent/10 border border-accent/40 rounded-xl p-4 text-center max-w-lg mx-auto transition-all animate-fade-in"
        >
          <p class="text-xs text-accent uppercase font-bold tracking-wider">Horario Seleccionado</p>
          <p class="text-lg font-bold text-ink-marketing mt-1">
            {{ wizardStore.bloqueSeleccionado.fecha }} de {{ wizardStore.bloqueSeleccionado.horaInicio }} a {{ wizardStore.bloqueSeleccionado.horaFin }}
          </p>
        </div>

        <!-- Botones de Navegación -->
        <div class="mt-8 flex items-center justify-between pt-4 border-t border-border-marketing/60">
          <button
            @click="wizardStore.retrocederPaso()"
            class="min-h-[44px] flex items-center gap-2 font-semibold px-6 py-2.5 rounded-lg text-sm bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing transition-colors"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Volver a Estilista</span>
          </button>

          <button
            @click="confirmarReservaPaso3"
            :disabled="!wizardStore.puedeAvanzarPaso3 || creandoReserva"
            class="min-h-[44px] flex items-center gap-2 font-semibold px-8 py-3 rounded-lg text-sm transition-all duration-200"
            :class="[
              wizardStore.puedeAvanzarPaso3 && !creandoReserva
                ? 'bg-primary hover:bg-primary-hover text-primary-foreground shadow-lg shadow-primary/20 cursor-pointer'
                : 'bg-surface-marketing/50 text-muted-marketing/50 border border-border-marketing cursor-not-allowed'
            ]"
          >
            <span v-if="creandoReserva">Apartando horario...</span>
            <span v-else>Continuar a Confirmación</span>
            <svg v-if="!creandoReserva" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </section>

      <!-- ======================================================== -->
      <!-- PASO 4: CONFIRMACIÓN Y PAGO (T-039 / T-044 / T-045) -->
      <!-- ======================================================== -->
      <section v-else-if="wizardStore.pasoActual === 4" class="space-y-6">
        <div class="text-center max-w-2xl mx-auto mb-6">
          <h1 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold mb-3">
            4. CONFIRMACIÓN Y PAGO
          </h1>
          <p class="text-muted-marketing text-sm sm:text-base">
            Revisa los detalles y completa el abono para asegurar tu cita.
          </p>
        </div>

        <!-- Alerta de Error en Pago -->
        <div
          v-if="errorPago"
          class="bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl p-4 text-center max-w-3xl mx-auto text-sm animate-fade-in flex items-center justify-center gap-2.5"
          data-testid="error-pago"
        >
          <svg class="w-5 h-5 text-rose-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span class="font-medium">{{ errorPago }}</span>
        </div>

        <!-- Banner Discreto del Contador Regresivo (ui.md §4.2) -->
        <div
          v-if="!reservaExpirada"
          class="bg-accent/10 border border-accent/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-3xl mx-auto shadow-sm"
          data-testid="banner-contador"
        >
          <div class="flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center text-accent shrink-0">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p class="text-sm font-medium text-ink-marketing">
                Horario reservado temporalmente por
                <span class="font-mono font-bold text-accent text-base sm:text-lg ml-1" data-testid="tiempo-restante">
                  {{ tiempoRestanteFormateado }} min
                </span>
              </p>
              <p class="text-xs text-muted-marketing mt-0.5">
                Completa el abono antes de que termine el tiempo para confirmar tu cita.
              </p>
            </div>
          </div>
        </div>

        <!-- Alerta cuando el tiempo expira -->
        <div
          v-else
          class="bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-2xl p-6 text-center max-w-3xl mx-auto animate-pulse"
          data-testid="alerta-expirada"
        >
          <div class="w-12 h-12 rounded-full bg-rose-500/20 mx-auto flex items-center justify-center text-rose-300 mb-3">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 class="font-bold text-lg text-rose-100">El tiempo de reserva temporal ha expirado</h3>
          <p class="text-sm text-rose-200/80 mt-1">El horario ha sido liberado para otros clientes. Te estamos redirigiendo para que elijas un nuevo horario disponible...</p>
        </div>

        <!-- Tarjeta de Resumen Completo -->
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
          <h3 class="font-display text-2xl text-ink-marketing uppercase font-bold tracking-wider border-b border-border-marketing/60 pb-3">
            Resumen de tu Cita
          </h3>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Servicio</p>
              <h4 class="font-bold text-lg text-ink-marketing mt-0.5">{{ wizardStore.servicioSeleccionado?.nombre }}</h4>
              <p class="text-xs text-muted-marketing mt-1">Duración estimada: {{ wizardStore.servicioSeleccionado?.duracionMinutos }} minutos</p>
            </div>

            <div>
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Estilista Asignado</p>
              <h4 class="font-bold text-lg text-ink-marketing mt-0.5">{{ wizardStore.peluqueroSeleccionado?.nombre }}</h4>
              <p class="text-xs text-muted-marketing mt-1">{{ wizardStore.esPeluqueroCualquiera ? 'Asignado según disponibilidad' : wizardStore.peluqueroSeleccionado?.especialidad }}</p>
            </div>

            <div>
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Fecha y Hora</p>
              <h4 class="font-bold text-lg text-accent mt-0.5">{{ wizardStore.bloqueSeleccionado?.fecha }}</h4>
              <p class="text-sm font-semibold text-ink-marketing mt-0.5">De {{ wizardStore.bloqueSeleccionado?.horaInicio }} a {{ wizardStore.bloqueSeleccionado?.horaFin }}</p>
            </div>

            <div>
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Precio Total</p>
              <h4 class="font-bold text-2xl text-accent mt-0.5">
                S/ {{ Number(wizardStore.servicioSeleccionado?.precio || wizardStore.reservaCreada?.precioSnapshot || 0).toFixed(2) }}
              </h4>
            </div>
          </div>

          <!-- Pasarela de Pagos Culqi o Identificación de Invitado (Fase 6 — T-044 / T-045) -->
          <div v-if="!authStore.isAuthenticated || !wizardStore.reservaCreada" class="mt-6 bg-bg-marketing/80 border border-border-marketing rounded-2xl p-5 sm:p-6 space-y-5">
            <div class="space-y-1">
              <h3 class="font-display text-lg font-bold text-ink-marketing uppercase tracking-wide">
                ¿Cómo deseas confirmar tu reserva?
              </h3>
              <p class="text-xs text-muted-marketing">
                No necesitas crear una cuenta para reservar. Elige una opción para habilitar el pago.
              </p>
            </div>

            <!-- Tabs de identificación rápida -->
            <div class="grid grid-cols-3 gap-2">
              <button
                type="button"
                @click="modoIdentificacion = 'INVITADO'"
                class="py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer"
                :class="modoIdentificacion === 'INVITADO' ? 'bg-accent text-bg-marketing border-accent' : 'bg-surface-marketing text-ink-marketing border-border-marketing hover:bg-white/5'"
              >
                Como invitado
              </button>
              <button
                type="button"
                @click="modoIdentificacion = 'GOOGLE'"
                class="py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer"
                :class="modoIdentificacion === 'GOOGLE' ? 'bg-accent text-bg-marketing border-accent' : 'bg-surface-marketing text-ink-marketing border-border-marketing hover:bg-white/5'"
              >
                Con Google
              </button>
              <button
                type="button"
                @click="modoIdentificacion = 'CUENTA'"
                class="py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer"
                :class="modoIdentificacion === 'CUENTA' ? 'bg-accent text-bg-marketing border-accent' : 'bg-surface-marketing text-ink-marketing border-border-marketing hover:bg-white/5'"
              >
                Tengo cuenta
              </button>
            </div>

            <!-- Opción 1: Invitado rápido -->
            <form v-if="modoIdentificacion === 'INVITADO'" @submit.prevent="confirmarDatosInvitado" class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="space-y-1.5">
                  <label class="text-xs font-bold text-ink-marketing block">Nombre de referencia *</label>
                  <input
                    v-model="guestForm.nombre"
                    type="text"
                    required
                    minlength="2"
                    placeholder="Ej. Carlos Pérez"
                    class="w-full rounded-xl border border-border-marketing bg-surface-marketing px-3.5 py-2.5 text-sm text-ink-marketing focus:outline-none focus:border-accent"
                  />
                </div>
                <div class="space-y-1.5">
                  <label class="text-xs font-bold text-ink-marketing block">Celular *</label>
                  <input
                    v-model="guestForm.telefono"
                    type="tel"
                    required
                    placeholder="Ej. 987654321"
                    class="w-full rounded-xl border border-border-marketing bg-surface-marketing px-3.5 py-2.5 text-sm text-ink-marketing font-mono focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="text-xs font-bold text-ink-marketing block">
                  Correo electrónico <span class="text-muted-marketing font-normal">(opcional)</span>
                </label>
                <input
                  v-model="guestForm.email"
                  type="email"
                  placeholder="tucorreo@ejemplo.com"
                  class="w-full rounded-xl border border-border-marketing bg-surface-marketing px-3.5 py-2.5 text-sm text-ink-marketing focus:outline-none focus:border-accent"
                />
                <p class="text-[11px] text-amber-300/90 flex items-center gap-1.5">
                  <span>⚠ Si no ingresas tu correo, no podremos enviarte el comprobante ni los detalles de tu cita por email.</span>
                </p>
              </div>

              <div v-if="errorInvitado" class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                {{ errorInvitado }}
              </div>

              <button
                type="submit"
                :disabled="procesandoInvitado || creandoReserva"
                class="w-full min-h-[44px] py-3 px-6 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-sm transition-all disabled:opacity-50 cursor-pointer"
              >
                {{ procesandoInvitado || creandoReserva ? 'Preparando pago...' : 'Continuar al pago' }}
              </button>
            </form>

            <!-- Opción 2: Google -->
            <div v-else-if="modoIdentificacion === 'GOOGLE'" class="space-y-3 text-center">
              <p class="text-xs text-muted-marketing">
                Inicia sesión en 1 clic con Google. Guardaremos tu horario elegido para que solo completes el pago al volver.
              </p>
              <a
                :href="googleAuthUrl"
                @click="guardarBorradorReserva"
                class="w-full flex justify-center items-center gap-3 rounded-xl border border-[#E3DCCB] bg-white px-4 py-3 text-sm font-semibold text-[#1B1918] shadow-sm hover:bg-[#F5F1E8] transition-colors min-h-[44px]"
              >
                <span>Continuar con Google</span>
              </a>
            </div>

            <!-- Opción 3: Login / Registro tradicional -->
            <div v-else class="space-y-3">
              <p class="text-xs text-muted-marketing">
                Ingresa con tu cuenta o regístrate con contraseña sin perder el servicio, barbero y horario seleccionado.
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  @click="irALoginConBorrador('/login')"
                  class="py-2.5 px-4 rounded-xl bg-accent text-bg-marketing font-bold text-xs hover:bg-accent/90 cursor-pointer min-h-[44px]"
                >
                  Iniciar sesión con contraseña
                </button>
                <button
                  type="button"
                  @click="irALoginConBorrador('/registro')"
                  class="py-2.5 px-4 rounded-xl bg-surface-marketing border border-border-marketing text-ink-marketing font-bold text-xs hover:bg-white/5 cursor-pointer min-h-[44px]"
                >
                  Crear cuenta nueva
                </button>
              </div>
            </div>
          </div>

          <!-- Pasarela de Pagos Culqi (Fase 6 — T-044 / T-045) -->
          <div v-else class="mt-6">
            <CulqiCheckout
              :monto-abono="wizardStore.servicioSeleccionado?.precio || wizardStore.reservaCreada?.precioSnapshot || 0"
              :precio-total="wizardStore.servicioSeleccionado?.precio || wizardStore.reservaCreada?.precioSnapshot || 0"
              :saldo-pendiente="0"
              :reserva-id="wizardStore.reservaCreada?.id"
              :descripcion="`Reserva ${wizardStore.servicioSeleccionado?.nombre || ''} - ${nombreBarberia}`"
              @token="onCulqiToken"
              @error="onCulqiError"
            />
          </div>
        </div>

        <!-- Botones de Navegación -->
        <div class="mt-8 flex justify-between max-w-3xl mx-auto">
          <button
            @click="wizardStore.retrocederPaso()"
            class="min-h-[44px] flex items-center gap-2 font-semibold px-6 py-2.5 rounded-lg text-sm bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing transition-colors"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Volver a Fecha y Hora</span>
          </button>
        </div>
      </section>

      <!-- ======================================================== -->
      <!-- PASO 5: CONFIRMACIÓN FINAL TRAS PAGO EXITOSO (T-048) -->
      <!-- ======================================================== -->
      <section v-else-if="wizardStore.pasoActual === 5" class="space-y-8 animate-fade-in max-w-3xl mx-auto" data-testid="seccion-confirmacion-final">
        <!-- Encabezado de Éxito -->
        <div class="text-center space-y-3">
          <div class="w-20 h-20 mx-auto rounded-full bg-emerald-500/20 border-2 border-emerald-500/50 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/10 mb-4 animate-bounce">
            <svg class="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <h1 class="font-display text-4xl sm:text-5xl text-accent tracking-wider uppercase font-bold" data-testid="titulo-confirmacion">
            ¡Cita Confirmada Exitosamente!
          </h1>
          <p class="text-muted-marketing text-sm sm:text-base max-w-xl mx-auto">
            Tu turno en {{ nombreBarberia }} ha sido asegurado. Hemos registrado tu pago correctamente.
          </p>
        </div>

        <!-- Tarjeta de Resumen Detallado con Datos Reales -->
        <div class="bg-surface-marketing border border-border-marketing/80 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl relative overflow-hidden">
          <!-- Borde decorativo superior -->
          <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-accent via-emerald-400 to-accent"></div>

          <div class="flex items-center justify-between border-b border-border-marketing/60 pb-4">
            <div>
              <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Estado de la Cita</span>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <span class="font-bold text-emerald-400 uppercase text-sm tracking-wide" data-testid="estado-confirmada">CONFIRMADA</span>
              </div>
            </div>

            <div class="text-right">
              <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Código de Reserva</span>
              <p class="font-mono text-xs sm:text-sm font-bold text-ink-marketing mt-0.5" data-testid="reserva-id-confirmada">
                {{ wizardStore.reservaCreada?.id || '—' }}
              </p>
            </div>
          </div>

          <!-- Grilla de Detalles -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <!-- Servicio -->
            <div class="space-y-1">
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Servicio</p>
              <h4 class="font-bold text-lg text-ink-marketing" data-testid="confirmacion-servicio">
                {{ wizardStore.servicioSeleccionado?.nombre }}
              </h4>
              <p class="text-xs text-muted-marketing flex items-center gap-1.5">
                <svg class="w-3.5 h-3.5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Duración: {{ wizardStore.servicioSeleccionado?.duracionMinutos || wizardStore.reservaCreada?.duracionSnapshotMinutos }} min
              </p>
            </div>

            <!-- Estilista -->
            <div class="space-y-1">
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Estilista</p>
              <h4 class="font-bold text-lg text-ink-marketing" data-testid="confirmacion-peluquero">
                {{ wizardStore.peluqueroSeleccionado?.nombre }}
              </h4>
              <p class="text-xs text-muted-marketing">
                {{ wizardStore.esPeluqueroCualquiera ? 'Asignado según disponibilidad' : wizardStore.peluqueroSeleccionado?.especialidad || 'Estilista Profesional' }}
              </p>
            </div>

            <!-- Fecha y Rango Horario -->
            <div class="space-y-1">
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Fecha y Hora</p>
              <h4 class="font-bold text-base text-accent" data-testid="confirmacion-fecha-hora">
                {{ wizardStore.bloqueSeleccionado?.fecha }}
              </h4>
              <p class="text-sm font-semibold text-ink-marketing">
                De {{ wizardStore.bloqueSeleccionado?.horaInicio }} a {{ wizardStore.bloqueSeleccionado?.horaFin }}
              </p>
            </div>

            <!-- Desglose de Pago -->
            <div class="space-y-1">
              <p class="text-xs text-muted-marketing font-semibold uppercase tracking-wider">Abono Pagado</p>
              <div class="flex items-center gap-2">
                <h4 class="font-bold text-2xl text-emerald-400" data-testid="confirmacion-abono">
                  S/ {{ Number(wizardStore.pagoCompletado?.montoAbono || wizardStore.servicioSeleccionado?.precio || 0).toFixed(2) }}
                </h4>
                <span class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Pagado
                </span>
              </div>
              <p v-if="wizardStore.pagoCompletado?.culqiChargeId" class="text-[11px] font-mono text-muted-marketing">
                ID Transacción: {{ wizardStore.pagoCompletado.culqiChargeId }}
              </p>
            </div>
          </div>

          <!-- Saldo Pendiente Condicional (Oculto si saldo === 0 según T-048) -->
          <div
            v-if="wizardStore.pagoCompletado && Number(wizardStore.pagoCompletado.saldoPendiente) > 0"
            class="mt-4 p-4 rounded-xl bg-accent/10 border border-accent/30 flex items-center justify-between"
            data-testid="seccion-saldo-pendiente"
          >
            <div>
              <p class="text-xs uppercase font-bold tracking-wider text-accent">Saldo pendiente a pagar en el local</p>
              <p class="text-xs text-muted-marketing mt-0.5">Se cancelará directamente en la barbería tras finalizar tu servicio.</p>
            </div>
            <div class="text-right">
              <span class="font-bold text-xl text-ink-marketing" data-testid="confirmacion-saldo">
                S/ {{ Number(wizardStore.pagoCompletado.saldoPendiente).toFixed(2) }}
              </span>
            </div>
          </div>
        </div>

        <!-- Botones de Acción Finales -->
        <div class="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <button
            @click="router.push(tenantPathSeguro('/mis-reservas'))"
            class="w-full sm:w-auto bg-primary hover:bg-primary-hover text-primary-foreground font-semibold px-8 py-3.5 rounded-xl text-sm transition-all duration-200 shadow-lg shadow-primary/20 flex items-center justify-center gap-2 cursor-pointer"
            data-testid="btn-ver-mis-reservas"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>Ver Mis Reservas</span>
          </button>

          <button
            @click="wizardStore.reiniciar()"
            class="w-full sm:w-auto bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing font-semibold px-6 py-3.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            data-testid="btn-nueva-reserva"
          >
            <svg class="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            <span>Reservar Otra Cita</span>
          </button>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useReservaWizardStore } from '../stores/reservaWizard';
import { useAuthStore } from '../stores/auth';
import { useTenantStore } from '../stores/tenant';
import AppHeader from '../components/AppHeader.vue';
import CalendarioDisponibilidad, { type BloqueSeleccionadoEvent } from '../components/CalendarioDisponibilidad.vue';
import CulqiCheckout from '../components/CulqiCheckout.vue';
import type { Servicio } from '@barberia-sodix/shared';

export interface PeluqueroConPerfil {
  id: string;
  nombre: string;
  email?: string;
  especialidad?: string | null;
  bio?: string | null;
  foto_url?: string | null;
  perfil?: {
    especialidad?: string;
    bio?: string;
    fotoUrl?: string;
  };
}

const route = useRoute();
const router = useRouter();
const wizardStore = useReservaWizardStore();
const authStore = useAuthStore();

const pasos = [
  { numero: 1, titulo: 'Servicio' },
  { numero: 2, titulo: 'Estilista' },
  { numero: 3, titulo: 'Fecha y Hora' },
  { numero: 4, titulo: 'Pago' },
];

const servicios = ref<Servicio[]>([]);
const cargandoServicios = ref(true);
const errorServicios = ref(false);

const peluqueros = ref<PeluqueroConPerfil[]>([]);
const cargandoPeluqueros = ref(true);
const errorPeluqueros = ref(false);

const creandoReserva = ref(false);
const errorCreacionReserva = ref<string | null>(null);
const errorPago = ref<string | null>(null);

// Flujo de invitado en Paso 4
const BORRADOR_STORAGE_KEY = 'sodix_reserva_borrador';
const modoIdentificacion = ref<'INVITADO' | 'GOOGLE' | 'CUENTA'>('INVITADO');
const guestForm = ref({ nombre: '', telefono: '', email: '' });
const procesandoInvitado = ref(false);
const errorInvitado = ref<string | null>(null);
const apiBaseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
function tenantPathSeguro(subpath: string): string {
  try {
    return useTenantStore().tenantPath(subpath);
  } catch {
    return subpath;
  }
}
const googleAuthUrl = `${apiBaseUrl}/api/auth/google?state=${encodeURIComponent(tenantPathSeguro('/reservar'))}`;
const nombreBarberia = (() => {
  try {
    return useTenantStore().nombre || 'Barbería Sodix';
  } catch {
    return 'Barbería Sodix';
  }
})();

// Estado del contador regresivo (T-039)
const segundosRestantes = ref<number>(0);
const tiempoRestanteFormateado = ref<string>('00:00');
const reservaExpirada = ref(false);
let timerInterval: ReturnType<typeof setInterval> | null = null;

const cargarServicios = async () => {
  try {
    cargandoServicios.value = true;
    errorServicios.value = false;
    const res = await fetch('/api/servicios');
    if (!res.ok) throw new Error('Error al obtener servicios');
    const data = await res.json();
    servicios.value = data;
  } catch {
    errorServicios.value = true;
  } finally {
    cargandoServicios.value = false;
  }
};

const cargarPeluqueros = async () => {
  try {
    cargandoPeluqueros.value = true;
    errorPeluqueros.value = false;
    const res = await fetch('/api/peluqueros');
    if (!res.ok) throw new Error('Error al obtener peluqueros');
    const data = await res.json();
    peluqueros.value = data;
  } catch {
    errorPeluqueros.value = true;
  } finally {
    cargandoPeluqueros.value = false;
  }
};

const irAPaso = (pasoNumero: number) => {
  wizardStore.setPaso(pasoNumero);
};

const onSlotSeleccionado = (slot: BloqueSeleccionadoEvent) => {
  errorCreacionReserva.value = null;

  const partesFecha = slot.fecha.split('-').map(Number);
  const y = partesFecha[0] ?? 2026;
  const m = partesFecha[1] ?? 1;
  const d = partesFecha[2] ?? 1;

  const partesHora = slot.horaInicio.split(':').map(Number);
  const hh = partesHora[0] ?? 0;
  const mm = partesHora[1] ?? 0;

  const fechaHora = new Date(y, m - 1, d, hh, mm, 0);

  wizardStore.seleccionarFechaHora(fechaHora.toISOString(), {
    fecha: slot.fecha,
    horaInicio: slot.horaInicio,
    horaFin: slot.horaFin,
  });
};

const guardarBorradorReserva = () => {
  try {
    sessionStorage.setItem(
      BORRADOR_STORAGE_KEY,
      JSON.stringify({
        servicioSeleccionado: wizardStore.servicioSeleccionado,
        peluqueroSeleccionado: wizardStore.peluqueroSeleccionado,
        fechaHoraInicio: wizardStore.fechaHoraInicio,
        bloqueSeleccionado: wizardStore.bloqueSeleccionado,
      }),
    );
  } catch {
    // Ignorar errores de almacenamiento
  }
};

const irALoginConBorrador = (ruta: '/login' | '/registro') => {
  guardarBorradorReserva();
  router.push({ path: ruta, query: { redirect: '/reservar' } });
};

const crearReservaTemporal = async () => {
  try {
    creandoReserva.value = true;
    errorCreacionReserva.value = null;

    const res = await fetch('/api/reservas', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        servicioId: wizardStore.servicioId,
        peluqueroId: wizardStore.peluqueroId || undefined,
        fechaHoraInicio: wizardStore.fechaHoraInicio,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        wizardStore.setPaso(4);
        return;
      }
      if (data?.error?.code === 'HORARIO_NO_DISPONIBLE' || res.status === 409) {
        errorCreacionReserva.value =
          data?.error?.message ||
          'Ese horario se acaba de ocupar. Elige otro para continuar.';
        wizardStore.seleccionarFechaHora('', undefined);
        wizardStore.setPaso(3);
        return;
      }
      throw new Error(
        data?.error?.message ||
          data?.message ||
          'No se pudo crear la reserva temporal.',
      );
    }

    const reservaData = await res.json();
    wizardStore.setReservaCreada(reservaData);
    wizardStore.setPaso(4);
    iniciarContadorRegresivo(reservaData.expiraEn);
  } catch (err: any) {
    errorCreacionReserva.value = err.message || 'Error al procesar la reserva temporal.';
  } finally {
    creandoReserva.value = false;
  }
};

const confirmarReservaPaso3 = async () => {
  if (!wizardStore.puedeAvanzarPaso3) return;

  if (!authStore.isAuthenticated) {
    wizardStore.setPaso(4);
    return;
  }

  await crearReservaTemporal();
};

const confirmarDatosInvitado = async () => {
  errorInvitado.value = null;
  procesandoInvitado.value = true;

  try {
    const res = await fetch('/api/auth/invitado', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: guestForm.value.nombre.trim(),
        telefono: guestForm.value.telefono.trim(),
        email: guestForm.value.email.trim(),
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        data?.error?.message ||
          data?.message ||
          'No se pudo validar tus datos de invitado.',
      );
    }

    authStore.user = data;
    authStore.initialized = true;
    await crearReservaTemporal();
  } catch (err: any) {
    errorInvitado.value = err?.message || 'Error al registrar datos de invitado.';
  } finally {
    procesandoInvitado.value = false;
  }
};

const iniciarContadorRegresivo = (expiraEnStr: string) => {
  detenerContador();
  reservaExpirada.value = false;

  const actualizar = () => {
    const expiraEnMs = new Date(expiraEnStr).getTime();
    const ahoraMs = Date.now();
    const difSeg = Math.max(0, Math.floor((expiraEnMs - ahoraMs) / 1000));
    segundosRestantes.value = difSeg;

    const m = String(Math.floor(difSeg / 60)).padStart(2, '0');
    const s = String(difSeg % 60).padStart(2, '0');
    tiempoRestanteFormateado.value = `${m}:${s}`;

    if (difSeg <= 0) {
      detenerContador();
      reservaExpirada.value = true;
      // Notificar y devolver automáticamente al paso 3 para liberar horario
      setTimeout(() => {
        wizardStore.seleccionarFechaHora('', undefined);
        wizardStore.setPaso(3);
      }, 2500);
    }
  };

  actualizar();
  timerInterval = setInterval(actualizar, 1000);
};

const detenerContador = () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
};

watch(
  () => wizardStore.pasoActual,
  (nuevoPaso) => {
    if (nuevoPaso === 4 && wizardStore.reservaCreada?.expiraEn) {
      iniciarContadorRegresivo(wizardStore.reservaCreada.expiraEn);
    } else if (nuevoPaso !== 4) {
      detenerContador();
    }
  },
);

watch(
  () => route.query.servicioId,
  (nuevoServicioId) => {
    if (nuevoServicioId && typeof nuevoServicioId === 'string' && servicios.value.length > 0) {
      const srv = servicios.value.find((s) => s.id === nuevoServicioId);
      if (srv) {
        wizardStore.seleccionarServicio(srv);
        wizardStore.setPaso(2);
      }
    }
  },
);

const onCulqiToken = async (tokenData: { id: string; raw?: any }) => {
  errorPago.value = null;
  if (!wizardStore.reservaCreada?.id) {
    errorPago.value = 'No se encontró la reserva activa para procesar el pago.';
    return;
  }

  const medioPago = tokenData.id.startsWith('ype_') ? 'YAPE' : 'TARJETA';

  try {
    const res = await fetch('/api/pagos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reservaId: wizardStore.reservaCreada.id,
        culqiToken: tokenData.id,
        medioPago,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new Error(
        errData?.error?.message ||
          errData?.message ||
          'El pago fue rechazado. Por favor intenta con otro medio de pago.',
      );
    }

    const pagoResultado = await res.json();
    detenerContador();
    wizardStore.setPagoCompletado(pagoResultado);
  } catch (err: any) {
    errorPago.value = err.message || 'Error al procesar el pago.';
  }
};

const onCulqiError = (errorMsg: string) => {
  errorPago.value = errorMsg || 'Ocurrió un error con la pasarela de pagos.';
};

onMounted(async () => {
  if (route.query.nuevo === 'true') {
    wizardStore.reiniciar();
    sessionStorage.removeItem(BORRADOR_STORAGE_KEY);
  }

  await Promise.all([cargarServicios(), cargarPeluqueros()]);

  const borradorRaw = sessionStorage.getItem(BORRADOR_STORAGE_KEY);
  if (borradorRaw) {
    try {
      const borrador = JSON.parse(borradorRaw);
      sessionStorage.removeItem(BORRADOR_STORAGE_KEY);
      if (borrador?.servicioSeleccionado && borrador?.fechaHoraInicio) {
        wizardStore.seleccionarServicio(borrador.servicioSeleccionado);
        wizardStore.seleccionarPeluquero(borrador.peluqueroSeleccionado || null);
        wizardStore.seleccionarFechaHora(borrador.fechaHoraInicio, borrador.bloqueSeleccionado);
        if (authStore.isAuthenticated) {
          await crearReservaTemporal();
        } else {
          wizardStore.setPaso(4);
        }
      }
    } catch {
      sessionStorage.removeItem(BORRADOR_STORAGE_KEY);
    }
  }

  if (route.query.servicioId && typeof route.query.servicioId === 'string') {
    const srv = servicios.value.find((s) => s.id === route.query.servicioId);
    if (srv) {
      wizardStore.seleccionarServicio(srv);
      wizardStore.setPaso(2);
    }
  }

  if (wizardStore.pasoActual === 4 && wizardStore.reservaCreada?.expiraEn) {
    iniciarContadorRegresivo(wizardStore.reservaCreada.expiraEn);
  }
});

onUnmounted(() => {
  detenerContador();
});
</script>
