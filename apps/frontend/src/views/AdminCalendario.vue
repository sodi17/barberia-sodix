<template>
  <AdminLayout>
    <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <!-- Encabezado de Página -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-semibold uppercase tracking-wider mb-2">
            <Calendar class="w-3.5 h-3.5" />
            <span>F-36 / T-063 / T-064 • Panel Administrativo</span>
          </div>
          <h1 class="text-3xl font-display font-bold tracking-tight text-ink-marketing">
            Calendario Maestro
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Supervisa la agenda completa de todos los barberos, horarios y estados de citas.
          </p>
        </div>

        <!-- Acciones rápidas: Selector de Vista y Filtro de Peluquero -->
        <div class="flex flex-wrap items-center gap-3">
          <!-- Filtro Peluquero -->
          <div class="relative">
            <select
              v-model="filtroPeluqueroId"
              @change="alCambiarFiltroPeluquero"
              class="bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent appearance-none pr-8 cursor-pointer font-medium"
              data-test="select-peluquero"
              data-testid="select-peluquero"
            >
              <option value="">Todos los Barberos</option>
              <option v-for="p in peluquerosDisponibles" :key="p.id" :value="p.id">
                {{ p.nombre }}
              </option>
            </select>
          </div>

          <!-- Selector de Vista (Semana / Día / Mes) -->
          <div class="flex items-center bg-surface-marketing border border-border-marketing rounded-xl p-1">
            <button
              type="button"
              @click="cambiarVista('semana')"
              class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[36px]"
              :class="vistaActiva === 'semana' ? 'bg-accent text-bg-marketing shadow-sm font-bold' : 'text-muted-marketing hover:text-ink-marketing'"
              data-test="btn-vista-semana"
              data-testid="btn-vista-semana"
            >
              Semana
            </button>
            <button
              type="button"
              @click="cambiarVista('dia')"
              class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[36px]"
              :class="vistaActiva === 'dia' ? 'bg-accent text-bg-marketing shadow-sm font-bold' : 'text-muted-marketing hover:text-ink-marketing'"
              data-test="btn-vista-dia"
              data-testid="btn-vista-dia"
            >
              Día
            </button>
            <button
              type="button"
              @click="cambiarVista('mes')"
              class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[36px]"
              :class="vistaActiva === 'mes' ? 'bg-accent text-bg-marketing shadow-sm font-bold' : 'text-muted-marketing hover:text-ink-marketing'"
              data-test="btn-vista-mes"
              data-testid="btn-vista-mes"
            >
              Mes
            </button>
          </div>
        </div>
      </div>

      <!-- Barra de Navegación Temporal (Anterior, Hoy, Siguiente, Selector Fecha) -->
      <div class="flex flex-wrap items-center justify-between gap-4 bg-surface-marketing border border-border-marketing rounded-2xl p-4 shadow-sm">
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="irAHoy"
            class="px-3 py-1.5 rounded-xl bg-accent/15 hover:bg-accent/25 text-accent border border-accent/30 text-xs font-semibold transition-all cursor-pointer min-h-[38px] flex items-center justify-center"
            data-test="btn-hoy"
            data-testid="btn-periodo-hoy"
          >
            Hoy
          </button>

          <button
            type="button"
            @click="navegarAnterior"
            class="p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 border border-border-marketing transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
            data-test="btn-anterior"
            data-testid="btn-periodo-anterior"
            title="Periodo anterior"
          >
            <ChevronLeft class="w-4 h-4" />
          </button>

          <button
            type="button"
            @click="navegarSiguiente"
            class="p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 border border-border-marketing transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
            data-test="btn-siguiente"
            data-testid="btn-periodo-siguiente"
            title="Periodo siguiente"
          >
            <ChevronRight class="w-4 h-4" />
          </button>

          <!-- Título del Rango Actual -->
          <div class="ml-2">
            <p class="text-sm font-bold text-ink-marketing font-display capitalize" data-testid="titulo-rango-actual">
              {{ textoRangoActual }}
            </p>
          </div>
        </div>

        <!-- Date Picker Directo -->
        <div class="flex items-center gap-2 self-end sm:self-auto">
          <span class="text-xs text-muted-marketing font-medium hidden sm:inline">Ir a fecha:</span>
          <input
            type="date"
            v-model="fechaSeleccionada"
            @change="alCambiarFechaPicker"
            class="bg-bg-marketing border border-border-marketing rounded-xl px-3 py-1.5 text-xs text-ink-marketing font-mono focus:outline-none focus:border-accent cursor-pointer min-h-[38px]"
            data-test="input-datepicker-calendario"
            data-testid="input-datepicker-calendario"
          />
        </div>
      </div>

      <!-- Métricas Resumen -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4" data-testid="metricas-calendario">
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent shrink-0">
            <Calendar class="w-5 h-5" />
          </div>
          <div>
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Total Citas</p>
            <p class="text-xl sm:text-2xl font-bold font-display text-ink-marketing" data-testid="metrica-total-reservas">
              {{ resumenData.totalReservas }}
            </p>
          </div>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <CheckCircle2 class="w-5 h-5" />
          </div>
          <div>
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Confirmadas</p>
            <p class="text-xl sm:text-2xl font-bold font-display text-emerald-400" data-testid="metrica-confirmadas">
              {{ resumenData.confirmadas }}
            </p>
          </div>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
            <CheckCheck class="w-5 h-5" />
          </div>
          <div>
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Completadas</p>
            <p class="text-xl sm:text-2xl font-bold font-display text-sky-400" data-testid="metrica-completadas">
              {{ resumenData.completadas }}
            </p>
          </div>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
          <div class="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <DollarSign class="w-5 h-5" />
          </div>
          <div>
            <p class="text-xs font-semibold text-muted-marketing uppercase tracking-wider">Ingresos Est.</p>
            <p class="text-xl sm:text-2xl font-bold font-display text-amber-400" data-testid="metrica-ingresos">
              S/ {{ Number(resumenData.ingresosTotales || 0).toFixed(2) }}
            </p>
          </div>
        </div>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="py-20 text-center space-y-3" data-testid="cargando-calendario">
        <Loader2 class="w-8 h-8 text-accent animate-spin mx-auto" />
        <p class="text-xs text-muted-marketing font-medium">Cargando calendario general...</p>
      </div>

      <!-- Error de Carga -->
      <div v-else-if="errorCarga" class="bg-surface-marketing border border-rose-500/30 rounded-3xl p-10 text-center space-y-4" data-testid="error-calendario">
        <AlertCircle class="w-10 h-10 text-rose-400 mx-auto" />
        <div class="space-y-1">
          <p class="text-base font-bold text-ink-marketing">No se pudo cargar el calendario</p>
          <p class="text-xs text-muted-marketing">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarDatosCalendario"
          class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Reintentar</span>
        </button>
      </div>

      <!-- Grilla del Calendario (Semana / Día) -->
      <div v-else-if="vistaActiva === 'semana' || vistaActiva === 'dia'" class="space-y-4" data-testid="grilla-calendario">
        <!-- Subselector de Día si estamos en vista Semana -->
        <div v-if="vistaActiva === 'semana'" class="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            v-for="dia in diasDeLaSemana"
            :key="dia.fechaStr"
            type="button"
            @click="diaSeleccionadoSemana = dia.fechaStr"
            class="px-4 py-2.5 rounded-2xl border text-xs font-semibold flex flex-col items-center gap-1 min-w-[90px] transition-all cursor-pointer shrink-0 min-h-[50px] justify-center"
            :class="diaSeleccionadoSemana === dia.fechaStr ? 'bg-accent/15 border-accent text-accent shadow-sm font-bold' : 'bg-surface-marketing border-border-marketing text-muted-marketing hover:text-ink-marketing'"
            :data-testid="`tab-dia-${dia.fechaStr}`"
          >
            <span class="text-[10px] uppercase font-bold tracking-wider">{{ dia.nombreDia }}</span>
            <span class="text-sm font-bold font-mono">{{ dia.numeroDia }}</span>
          </button>
        </div>

        <!-- Vista móvil: un peluquero a la vez -->
        <div class="block md:hidden space-y-4" data-test="vista-mobile-calendario" data-testid="vista-mobile-calendario">
          <!-- Selector de Peluquero Mobile (Pills / Tabs Táctiles con Conteo de Citas) -->
          <div class="space-y-2">
            <p class="text-xs font-bold text-muted-marketing uppercase tracking-wider flex items-center gap-1.5 px-1">
              <User class="w-3.5 h-3.5 text-accent" />
              <span>Seleccionar Barbero:</span>
            </p>
            <div
              class="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none"
              data-test="mobile-barber-selector"
              data-testid="mobile-barber-selector"
            >
              <button
                v-for="pel in peluquerosVisibles"
                :key="pel.id"
                type="button"
                @click="peluqueroActivoMobileId = pel.id"
                class="px-3.5 py-2 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer shrink-0 min-h-[44px]"
                :class="peluqueroActivoMobileId === pel.id ? 'bg-accent text-bg-marketing border-accent shadow-md font-bold' : 'bg-surface-marketing border-border-marketing text-muted-marketing hover:text-ink-marketing'"
                :data-test="`mobile-tab-peluquero-${pel.id}`"
                :data-testid="`mobile-tab-peluquero-${pel.id}`"
              >
                <div
                  class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                  :class="peluqueroActivoMobileId === pel.id ? 'bg-bg-marketing text-accent' : 'bg-accent/15 text-accent'"
                >
                  {{ pel.nombre.charAt(0).toUpperCase() }}
                </div>
                <div class="text-left">
                  <p class="truncate max-w-[120px]">{{ pel.nombre }}</p>
                  <p
                    class="text-[9px] font-mono"
                    :class="peluqueroActivoMobileId === pel.id ? 'text-bg-marketing/80 font-semibold' : 'text-muted-marketing'"
                  >
                    {{ contarCitasPeluqueroDia(pel.id, diaActivoStr) }} citas
                  </p>
                </div>
              </button>
            </div>
          </div>

          <!-- Timeline Individual del Peluquero Activo -->
          <div
            v-if="peluqueroActivoMobile"
            class="bg-surface-marketing border border-border-marketing rounded-3xl p-4 space-y-4 shadow-sm"
            data-test="mobile-timeline-peluquero"
            data-testid="mobile-timeline-peluquero"
          >
            <!-- Header del Peluquero Activo -->
            <div class="flex items-center justify-between pb-3 border-b border-border-marketing/60">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent text-sm font-bold shrink-0">
                  {{ peluqueroActivoMobile.nombre.charAt(0).toUpperCase() }}
                </div>
                <div>
                  <h3 class="font-display font-bold text-sm text-ink-marketing" data-testid="mobile-peluquero-nombre">
                    {{ peluqueroActivoMobile.nombre }}
                  </h3>
                  <p class="text-[10px] text-muted-marketing font-mono">{{ peluqueroActivoMobile.email }}</p>
                </div>
              </div>
              <div class="text-right">
                <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent/15 text-accent border border-accent/30 font-mono">
                  {{ contarCitasPeluqueroDia(peluqueroActivoMobile.id, diaActivoStr) }} citas hoy
                </span>
              </div>
            </div>

            <!-- Lista de Franjas Horarias (Timeline vertical a ancho completo) -->
            <div class="space-y-2">
              <div
                v-for="franja in franjasHorarias"
                :key="`mobile-${peluqueroActivoMobile.id}-${franja}`"
                class="flex items-stretch gap-3 min-h-[50px] p-2 rounded-2xl border transition-colors"
                :class="esFranjaLaboral(peluqueroActivoMobile.id, diaActivoStr, franja) ? 'bg-bg-marketing/60 border-border-marketing/40' : 'bg-black/20 border-border-marketing/20 opacity-50'"
                :data-testid="`mobile-franja-${franja}`"
              >
                <!-- Etiqueta Hora -->
                <div class="w-14 flex items-center justify-center font-mono text-xs font-bold text-muted-marketing select-none shrink-0 border-r border-border-marketing/40 pr-2">
                  {{ franja }}
                </div>

                <!-- Contenido de la Franja -->
                <div class="flex-1 flex flex-col justify-center">
                  <!-- Citas en esta Franja -->
                  <div
                    v-for="cita in obtenerCitasCelda(peluqueroActivoMobile.id, diaActivoStr, franja)"
                    :key="`mobile-cita-${cita.id}`"
                    @click="abrirDetalleCita(cita)"
                    class="rounded-xl p-2.5 text-xs transition-all cursor-pointer shadow-md space-y-1.5 border hover:scale-[1.01] active:scale-[0.99] min-h-[44px]"
                    :class="obtenerClaseEstadoCita(cita.estado)"
                    :data-test="`reserva-card-${cita.id}`"
                    :data-testid="`mobile-cita-card-${cita.id}`"
                  >
                    <div class="flex items-center justify-between gap-1">
                      <span class="font-bold text-xs truncate">{{ cita.clienteNombre }}</span>
                      <span class="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-black/25">
                        {{ cita.horaInicioStr || formatearHoraLima(cita.fechaHoraInicio) }} - {{ cita.horaFinStr || formatearHoraLima(cita.fechaHoraFin) }}
                      </span>
                    </div>
                    <div class="flex items-center justify-between text-[11px] opacity-90">
                      <span class="truncate">{{ cita.servicioNombre }}</span>
                      <span class="font-mono font-bold">S/ {{ Number(cita.precioSnapshot).toFixed(2) }}</span>
                    </div>
                    <div class="flex items-center justify-between text-[10px] pt-0.5 border-t border-white/10">
                      <span class="font-semibold uppercase tracking-wider">{{ cita.estado }}</span>
                      <span v-if="cita.pago" class="font-mono text-emerald-400 font-bold">PAGADO</span>
                    </div>
                  </div>

                  <!-- Cierre / Feriado / Excepción -->
                  <div
                    v-if="obtenerExcepcionCelda(peluqueroActivoMobile.id, diaActivoStr, franja) && obtenerCitasCelda(peluqueroActivoMobile.id, diaActivoStr, franja).length === 0"
                    class="text-[11px] text-amber-400 font-semibold text-center py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl"
                    data-testid="mobile-excepcion-alerta"
                  >
                    {{ obtenerExcepcionCelda(peluqueroActivoMobile.id, diaActivoStr, franja)?.motivo || 'Cierre / Feriado' }}
                  </div>

                  <!-- Franja Vacía y Disponible -->
                  <div
                    v-else-if="obtenerCitasCelda(peluqueroActivoMobile.id, diaActivoStr, franja).length === 0"
                    class="text-[10px] text-muted-marketing/60 italic pl-1"
                  >
                    <span v-if="esFranjaLaboral(peluqueroActivoMobile.id, diaActivoStr, franja)">Disponible</span>
                    <span v-else>Fuera de jornada</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Vista escritorio: grilla multi-columna -->
        <div class="hidden md:block bg-surface-marketing border border-border-marketing rounded-3xl p-4 sm:p-6 overflow-x-auto shadow-sm" data-test="vista-desktop-calendario" data-testid="vista-desktop-calendario">
          <!-- Cabecera de Columnas: Peluqueros -->
          <div class="grid gap-4 min-w-[700px]" :style="{ gridTemplateColumns: `80px repeat(${peluquerosVisibles.length || 1}, minmax(200px, 1fr))` }">
            <!-- Columna de Horas (Header) -->
            <div class="p-3 text-center text-xs font-bold text-muted-marketing uppercase tracking-wider border-b border-border-marketing">
              Hora
            </div>

            <!-- Columnas de Cada Peluquero (Header) -->
            <div
              v-for="pel in peluquerosVisibles"
              :key="pel.id"
              class="p-3 text-center border-b border-border-marketing space-y-1"
              :data-testid="`col-peluquero-header-${pel.id}`"
            >
              <div class="flex items-center justify-center gap-2">
                <div class="w-7 h-7 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-accent text-xs font-bold shrink-0">
                  <User class="w-3.5 h-3.5" />
                </div>
                <p class="text-xs font-bold text-ink-marketing truncate">{{ pel.nombre }}</p>
              </div>
              <p class="text-[10px] text-muted-marketing truncate">{{ pel.email }}</p>
            </div>
          </div>

          <!-- Filas de Franjas Horarias (08:00 a 20:30) -->
          <div class="space-y-1.5 mt-2 min-w-[700px]">
            <div
              v-for="franja in franjasHorarias"
              :key="franja"
              class="grid gap-4 items-stretch min-h-[56px] border-t border-border-marketing/30 pt-1.5"
              :style="{ gridTemplateColumns: `80px repeat(${peluquerosVisibles.length || 1}, minmax(200px, 1fr))` }"
            >
              <!-- Etiqueta de Hora -->
              <div class="flex items-center justify-center text-[11px] font-mono text-muted-marketing font-semibold select-none">
                {{ franja }}
              </div>

              <!-- Celda de Cada Peluquero -->
              <div
                v-for="pel in peluquerosVisibles"
                :key="`${pel.id}-${franja}`"
                class="rounded-xl p-1 relative flex flex-col justify-center min-h-[50px] transition-colors"
                :class="esFranjaLaboral(pel.id, diaActivoStr, franja) ? 'bg-bg-marketing/60 hover:bg-bg-marketing' : 'bg-black/30 border border-border-marketing/40 opacity-40'"
                :data-testid="`celda-${pel.id}-${franja}`"
              >
                <!-- Si hay cita en esta franja para este peluquero -->
                <div
                  v-for="cita in obtenerCitasCelda(pel.id, diaActivoStr, franja)"
                  :key="cita.id"
                  @click="abrirDetalleCita(cita)"
                  class="rounded-lg p-2 text-xs transition-all cursor-pointer shadow-md space-y-1 border"
                  :class="obtenerClaseEstadoCita(cita.estado)"
                  :data-test="`reserva-card-${cita.id}`"
                  :data-testid="`cita-item-${cita.id}`"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-bold text-[11px] truncate">{{ cita.clienteNombre }}</span>
                    <span class="text-[9px] font-mono font-semibold px-1 rounded bg-black/20">
                      {{ cita.horaInicioStr || formatearHoraLima(cita.fechaHoraInicio) }} - {{ cita.horaFinStr || formatearHoraLima(cita.fechaHoraFin) }}
                    </span>
                  </div>
                  <div class="flex items-center justify-between text-[10px] opacity-90 truncate">
                    <span>{{ cita.servicioNombre }}</span>
                    <span class="font-mono">S/ {{ Number(cita.precioSnapshot).toFixed(2) }}</span>
                  </div>
                  <div class="flex items-center justify-between text-[9px]">
                    <span class="font-semibold uppercase tracking-wider">{{ cita.estado }}</span>
                    <span v-if="cita.pago" class="font-mono text-emerald-400">PAGADO</span>
                  </div>
                </div>

                <!-- Si hay excepción/cierre en este día -->
                <div
                  v-if="obtenerExcepcionCelda(pel.id, diaActivoStr, franja)"
                  class="text-[10px] text-amber-400 font-semibold text-center italic py-1 bg-amber-500/10 border border-amber-500/20 rounded-lg"
                >
                  {{ obtenerExcepcionCelda(pel.id, diaActivoStr, franja)?.motivo || 'Cierre / Feriado' }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Vista Mes -->
      <div v-else-if="vistaActiva === 'mes'" class="space-y-4" data-testid="vista-mes-calendario">
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div
            v-for="dia in diasDelMes"
            :key="dia.fechaStr"
            class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 space-y-3"
            :data-testid="`dia-mes-${dia.fechaStr}`"
          >
            <div class="flex items-center justify-between border-b border-border-marketing/60 pb-2">
              <span class="font-display font-bold text-sm text-ink-marketing">{{ dia.nombreDia }}</span>
              <span class="font-mono text-xs text-accent font-semibold">{{ dia.fechaStr }}</span>
            </div>

            <div class="space-y-1.5">
              <div v-if="dia.citas.length === 0" class="text-center py-4 text-[11px] text-muted-marketing">
                Sin citas agendadas
              </div>
              <div
                v-for="c in dia.citas"
                :key="c.id"
                @click="abrirDetalleCita(c)"
                class="p-2 rounded-xl border text-xs cursor-pointer transition-all hover:scale-[1.02]"
                :class="obtenerClaseEstadoCita(c.estado)"
                :data-test="`reserva-card-${c.id}`"
              >
                <div class="flex justify-between items-center text-[10px]">
                  <span class="font-bold truncate">{{ c.peluqueroNombre }}</span>
                  <span class="font-mono">{{ c.horaInicioStr || formatearHoraLima(c.fechaHoraInicio) }}</span>
                </div>
                <p class="text-[11px] truncate font-medium">{{ c.clienteNombre }} - {{ c.servicioNombre }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Detalle de Cita (Admin) con T-067 (Reasignar) y T-068 (Cancelar / Reembolsar) -->
    <div
      v-if="modalDetalleAbierto && citaSeleccionada"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      data-testid="modal-detalle-cita-admin"
    >
      <div class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          @click="modalDetalleAbierto = false"
          class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          data-test="close-modal-btn"
          data-testid="btn-cerrar-modal-detalle"
        >
          <X class="w-5 h-5" />
        </button>

        <div class="space-y-1 pr-8">
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
            <Calendar class="w-4 h-4 text-accent" />
            <span>Detalle de la Cita</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold">
            Detalle de Reserva {{ citaSeleccionada.id.slice(0, 8) }}
          </h2>
        </div>

        <div class="space-y-4 text-xs">
          <!-- Estado de la Cita -->
          <div class="flex items-center justify-between p-3 rounded-xl border" :class="obtenerClaseEstadoCita(citaSeleccionada.estado)">
            <span class="font-bold uppercase tracking-wider">Estado</span>
            <span class="font-bold font-display text-sm">{{ citaSeleccionada.estado }}</span>
          </div>

          <!-- Feedback de Notificaciones -->
          <div v-if="mensajeExitoAccion" class="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 font-semibold">
            {{ mensajeExitoAccion }}
          </div>
          <div v-if="mensajeErrorAccion" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 font-semibold">
            {{ mensajeErrorAccion }}
          </div>

          <!-- Datos del Cliente -->
          <div class="bg-bg-marketing border border-border-marketing/80 rounded-2xl p-4 space-y-2">
            <p class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Información del Cliente</p>
            <div class="space-y-1">
              <p class="text-sm font-bold text-ink-marketing" data-testid="detalle-cliente-nombre">{{ citaSeleccionada.clienteNombre }}</p>
              <p class="text-muted-marketing font-mono">{{ citaSeleccionada.clienteEmail }}</p>
              <p v-if="citaSeleccionada.clienteTelefono" class="text-muted-marketing font-mono">{{ citaSeleccionada.clienteTelefono }}</p>
            </div>
          </div>

          <!-- Datos del Servicio y Peluquero -->
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-bg-marketing border border-border-marketing/80 rounded-2xl p-3.5 space-y-1">
              <p class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Peluquero Asignado</p>
              <p class="font-bold text-ink-marketing text-xs truncate" data-testid="detalle-peluquero-nombre">{{ citaSeleccionada.peluqueroNombre }}</p>
            </div>

            <div class="bg-bg-marketing border border-border-marketing/80 rounded-2xl p-3.5 space-y-1">
              <p class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Servicio</p>
              <p class="font-bold text-ink-marketing text-xs truncate" data-testid="detalle-servicio-nombre">{{ citaSeleccionada.servicioNombre }}</p>
              <p class="text-muted-marketing text-[11px]">{{ citaSeleccionada.duracionSnapshotMinutos }} min • S/ {{ Number(citaSeleccionada.precioSnapshot).toFixed(2) }}</p>
            </div>
          </div>

          <!-- Horario y Precio -->
          <div class="bg-bg-marketing border border-border-marketing/80 rounded-2xl p-4 space-y-2">
            <div class="flex justify-between items-center">
              <span class="text-muted-marketing">Fecha y Hora:</span>
              <span class="font-mono font-bold text-ink-marketing">
                {{ citaSeleccionada.fechaStr || formatearFechaLima(citaSeleccionada.fechaHoraInicio) }} ({{ citaSeleccionada.horaInicioStr || formatearHoraLima(citaSeleccionada.fechaHoraInicio) }} - {{ citaSeleccionada.horaFinStr || formatearHoraLima(citaSeleccionada.fechaHoraFin) }})
              </span>
            </div>
            <div class="flex justify-between items-center border-t border-border-marketing/60 pt-2">
              <span class="text-muted-marketing font-bold">Precio Total:</span>
              <span class="font-display font-bold text-base text-accent">S/ {{ Number(citaSeleccionada.precioSnapshot).toFixed(2) }}</span>
            </div>
            <div v-if="citaSeleccionada.pago" class="flex justify-between items-center text-[11px] text-muted-marketing">
              <span>Método: {{ citaSeleccionada.pago.medioPago }} ({{ citaSeleccionada.pago.estado }})</span>
              <span>Abono: S/ {{ Number(citaSeleccionada.pago.montoAbono).toFixed(2) }}</span>
            </div>
          </div>

          <!-- Sección T-067: Reasignar Barbero -->
          <div
            v-if="citaSeleccionada.estado === 'CONFIRMADA' || citaSeleccionada.estado === 'PENDIENTE_PAGO'"
            class="bg-bg-marketing border border-border-marketing/80 rounded-2xl p-4 space-y-2.5"
          >
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Reasignar Barbero (T-067)</span>
              <span v-if="guardandoReasignacion" class="text-[10px] text-accent animate-pulse font-medium">Procesando...</span>
            </div>
            <div class="flex items-center gap-2">
              <select
                v-model="peluqueroReasignarId"
                class="flex-1 bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent"
                :disabled="guardandoReasignacion"
              >
                <option v-for="p in peluquerosDisponibles" :key="p.id" :value="p.id">
                  {{ p.nombre }}
                </option>
              </select>
              <button
                type="button"
                @click="ejecutarReasignacion"
                :disabled="guardandoReasignacion || peluqueroReasignarId === citaSeleccionada.peluqueroId"
                class="px-3 py-2 rounded-xl bg-accent text-bg-marketing font-bold text-xs hover:bg-accent/90 disabled:opacity-40 transition-all cursor-pointer min-h-[38px]"
              >
                Reasignar
              </button>
            </div>
          </div>
        </div>

        <!-- Acciones Inferiores (T-068 Cancelar / Reembolsar) -->
        <div class="pt-3 border-t border-border-marketing/60 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <!-- Botón Cancelar (T-068) -->
            <button
              v-if="citaSeleccionada.estado === 'CONFIRMADA' || citaSeleccionada.estado === 'PENDIENTE_PAGO'"
              type="button"
              @click="ejecutarCancelacion"
              :disabled="procesandoAccion"
              class="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold transition-all disabled:opacity-40 cursor-pointer min-h-[40px]"
            >
              Cancelar Cita
            </button>

            <!-- Botón Reembolso Culqi (T-068) -->
            <button
              v-if="citaSeleccionada.pago && citaSeleccionada.pago.medioPago !== 'EFECTIVO' && citaSeleccionada.pago.estado !== 'REEMBOLSADO' && citaSeleccionada.pago.estado !== 'ANULADO'"
              type="button"
              @click="ejecutarReembolso"
              :disabled="procesandoAccion"
              class="px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold transition-all disabled:opacity-40 cursor-pointer min-h-[40px]"
            >
              Reembolsar Culqi
            </button>
          </div>

          <button
            type="button"
            @click="modalDetalleAbierto = false"
            class="px-5 py-2 rounded-xl text-xs font-bold text-ink-marketing bg-surface-marketing border border-border-marketing hover:bg-white/5 cursor-pointer min-h-[40px]"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  CheckCheck,
  DollarSign,
  User,
  AlertCircle,
  RefreshCw,
  Loader2,
  X,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import type {
  AdminCalendarioResponse,
  PeluqueroCalendarioAdminDto,
  ReservaCalendarioAdminDto,
  ExcepcionCalendarioAdminDto,
  HorarioLaboralCalendarioAdminDto,
  ResumenCalendarioAdminDto,
  VistaCalendarioAdmin,
} from '@barberia-sodix/shared';

const formatearFechaLima = (isoStr?: string): string => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
};

const formatearHoraLima = (isoStr?: string): string => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
};

const obtenerHoyLimaStr = (): string => {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
};

const vistaActiva = ref<VistaCalendarioAdmin>('semana');
const fechaSeleccionada = ref<string>(obtenerHoyLimaStr());
const diaSeleccionadoSemana = ref<string>(obtenerHoyLimaStr());
const filtroPeluqueroId = ref<string>('');
const peluqueroActivoMobileId = ref<string>('');

const cargando = ref(true);
const errorCarga = ref(false);
const errorMensaje = ref('');

const calendarioData = ref<AdminCalendarioResponse | null>(null);
const peluquerosDisponibles = ref<PeluqueroCalendarioAdminDto[]>([]);

// Modal Detalle & Acciones
const modalDetalleAbierto = ref(false);
const citaSeleccionada = ref<ReservaCalendarioAdminDto | null>(null);
const peluqueroReasignarId = ref<string>('');
const guardandoReasignacion = ref(false);
const procesandoAccion = ref(false);
const mensajeExitoAccion = ref('');
const mensajeErrorAccion = ref('');

// Franjas de 30 minutos de 08:00 a 20:30
const franjasHorarias = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
  '20:00', '20:30',
];

const calcularSiguienteFranja = (franjaHora: string): string => {
  const [h = 0, m = 0] = franjaHora.split(':').map(Number);
  const totalMin = h * 60 + m + 30;
  const nh = Math.floor(totalMin / 60);
  const nm = totalMin % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
};

const diaActivoStr = computed(() => {
  if (vistaActiva.value === 'dia') return fechaSeleccionada.value;
  return diaSeleccionadoSemana.value;
});

const resumenData = computed<ResumenCalendarioAdminDto>(() => {
  return (
    calendarioData.value?.resumen || {
      totalReservas: 0,
      confirmadas: 0,
      completadas: 0,
      canceladas: 0,
      noShow: 0,
      ingresosTotales: 0,
    }
  );
});

const peluquerosVisibles = computed<PeluqueroCalendarioAdminDto[]>(() => {
  if (!calendarioData.value) return [];
  if (filtroPeluqueroId.value) {
    return calendarioData.value.peluqueros.filter((p: PeluqueroCalendarioAdminDto) => p.id === filtroPeluqueroId.value);
  }
  return calendarioData.value.peluqueros;
});

// Peluquero seleccionado en vista Mobile
const peluqueroActivoMobile = computed<PeluqueroCalendarioAdminDto | null>(() => {
  if (peluquerosVisibles.value.length === 0) return null;
  const encontrado = peluquerosVisibles.value.find((p: PeluqueroCalendarioAdminDto) => p.id === peluqueroActivoMobileId.value);
  return encontrado || peluquerosVisibles.value[0] || null;
});

// Mantener sincronizado el peluquero mobile al cambiar lista de visibles
watch(
  peluquerosVisibles,
  (nuevosPeluqueros) => {
    if (nuevosPeluqueros.length > 0) {
      const existe = nuevosPeluqueros.some((p: PeluqueroCalendarioAdminDto) => p.id === peluqueroActivoMobileId.value);
      if (!existe) {
        peluqueroActivoMobileId.value = nuevosPeluqueros[0]?.id || '';
      }
    } else {
      peluqueroActivoMobileId.value = '';
    }
  },
  { immediate: true },
);

const diasDeLaSemana = computed(() => {
  if (!calendarioData.value) return [];
  const dias = [];
  const inicio = new Date(`${calendarioData.value.fechaInicio}T12:00:00Z`);
  const nombres = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  for (let i = 0; i < 7; i++) {
    const cur = new Date(inicio);
    cur.setUTCDate(inicio.getUTCDate() + i);
    const fechaStr = cur.toISOString().slice(0, 10);
    dias.push({
      fechaStr,
      nombreDia: nombres[i],
      numeroDia: cur.getUTCDate(),
    });
  }
  return dias;
});

const diasDelMes = computed(() => {
  if (!calendarioData.value || vistaActiva.value !== 'mes') return [];
  const dias = [];
  const inicio = new Date(`${calendarioData.value.fechaInicio}T12:00:00Z`);
  const fin = new Date(`${calendarioData.value.fechaFin}T12:00:00Z`);

  const cur = new Date(inicio);
  while (cur <= fin) {
    const fechaStr = cur.toISOString().slice(0, 10);
    const citasDia = (calendarioData.value.reservas || []).filter(
      (r: ReservaCalendarioAdminDto) => {
        const rFecha = r.fechaStr || formatearFechaLima(r.fechaHoraInicio);
        return rFecha === fechaStr;
      },
    );

    dias.push({
      fechaStr,
      nombreDia: cur.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' }),
      citas: citasDia,
    });

    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dias;
});

const textoRangoActual = computed(() => {
  if (!calendarioData.value) return '';
  if (vistaActiva.value === 'dia') {
    return `Día: ${fechaSeleccionada.value}`;
  }
  if (vistaActiva.value === 'mes') {
    return `Mes: ${calendarioData.value.fechaInicio.slice(0, 7)}`;
  }
  return `Semana: ${calendarioData.value.fechaInicio} al ${calendarioData.value.fechaFin}`;
});

// Cargar Datos
const cargarDatosCalendario = async () => {
  cargando.value = true;
  errorCarga.value = false;
  errorMensaje.value = '';

  try {
    const params = new URLSearchParams();
    params.set('fecha', fechaSeleccionada.value);
    params.set('vista', vistaActiva.value);
    if (filtroPeluqueroId.value) {
      params.set('peluqueroId', filtroPeluqueroId.value);
    }

    const res = await fetch(`/api/admin/calendario?${params.toString()}`);
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al obtener el calendario.');
    }

    calendarioData.value = data;
    if (data.peluqueros) {
      peluquerosDisponibles.value = data.peluqueros;
      if (!peluqueroActivoMobileId.value && data.peluqueros.length > 0) {
        peluqueroActivoMobileId.value = data.peluqueros[0].id;
      }
    }

    // Sincronizar día activo de la semana
    if (vistaActiva.value === 'semana') {
      if (
        fechaSeleccionada.value >= data.fechaInicio &&
        fechaSeleccionada.value <= data.fechaFin
      ) {
        diaSeleccionadoSemana.value = fechaSeleccionada.value;
      } else {
        diaSeleccionadoSemana.value = data.fechaInicio;
      }
    }
  } catch (err: any) {
    errorCarga.value = true;
    errorMensaje.value = err?.message || 'Error al conectar con el servidor.';
  } finally {
    cargando.value = false;
  }
};

const alCambiarFiltroPeluquero = () => {
  if (filtroPeluqueroId.value) {
    peluqueroActivoMobileId.value = filtroPeluqueroId.value;
  }
  cargarDatosCalendario();
};

// Navegación
const cambiarVista = (nuevaVista: VistaCalendarioAdmin) => {
  vistaActiva.value = nuevaVista;
  cargarDatosCalendario();
};

const navegarAnterior = () => {
  const d = new Date(`${fechaSeleccionada.value}T12:00:00Z`);
  if (vistaActiva.value === 'dia') {
    d.setUTCDate(d.getUTCDate() - 1);
  } else if (vistaActiva.value === 'mes') {
    d.setUTCMonth(d.getUTCMonth() - 1);
  } else {
    d.setUTCDate(d.getUTCDate() - 7);
  }
  fechaSeleccionada.value = d.toISOString().slice(0, 10);
  cargarDatosCalendario();
};

const navegarSiguiente = () => {
  const d = new Date(`${fechaSeleccionada.value}T12:00:00Z`);
  if (vistaActiva.value === 'dia') {
    d.setUTCDate(d.getUTCDate() + 1);
  } else if (vistaActiva.value === 'mes') {
    d.setUTCMonth(d.getUTCMonth() + 1);
  } else {
    d.setUTCDate(d.getUTCDate() + 7);
  }
  fechaSeleccionada.value = d.toISOString().slice(0, 10);
  cargarDatosCalendario();
};

const irAHoy = () => {
  fechaSeleccionada.value = obtenerHoyLimaStr();
  diaSeleccionadoSemana.value = fechaSeleccionada.value;
  cargarDatosCalendario();
};

const alCambiarFechaPicker = () => {
  diaSeleccionadoSemana.value = fechaSeleccionada.value;
  cargarDatosCalendario();
};

// Funciones de Celda con soporte de rango de franja e ISO Lima
const obtenerCitasCelda = (peluqueroId: string, fechaStr: string, franjaHora: string) => {
  if (!calendarioData.value?.reservas) return [];
  const sigFranja = calcularSiguienteFranja(franjaHora);
  return calendarioData.value.reservas.filter((r: ReservaCalendarioAdminDto) => {
    if (r.peluqueroId !== peluqueroId) return false;
    const rFecha = r.fechaStr || formatearFechaLima(r.fechaHoraInicio);
    const rHora = r.horaInicioStr || formatearHoraLima(r.fechaHoraInicio);
    return rFecha === fechaStr && rHora >= franjaHora && rHora < sigFranja;
  });
};

const contarCitasPeluqueroDia = (peluqueroId: string, fechaStr: string): number => {
  if (!calendarioData.value?.reservas) return 0;
  return calendarioData.value.reservas.filter(
    (r: ReservaCalendarioAdminDto) => {
      if (r.peluqueroId !== peluqueroId) return false;
      const rFecha = r.fechaStr || formatearFechaLima(r.fechaHoraInicio);
      return rFecha === fechaStr;
    },
  ).length;
};

const obtenerExcepcionCelda = (peluqueroId: string, fechaStr: string, _franjaHora: string) => {
  if (!calendarioData.value?.excepciones) return null;
  return calendarioData.value.excepciones.find((e: ExcepcionCalendarioAdminDto) => {
    if (e.fecha !== fechaStr) return false;
    if (e.peluqueroId !== null && e.peluqueroId !== peluqueroId) return false;
    return true;
  });
};

const esFranjaLaboral = (peluqueroId: string, fechaStr: string, franjaHora: string) => {
  const exc = obtenerExcepcionCelda(peluqueroId, fechaStr, franjaHora);
  if (exc && exc.tipo === 'CIERRE') return false;

  const d = new Date(`${fechaStr}T12:00:00Z`);
  const diaSemana = d.getUTCDay();
  const horario = calendarioData.value?.horariosLaborales?.find(
    (h: HorarioLaboralCalendarioAdminDto) => h.peluqueroId === peluqueroId && h.diaSemana === diaSemana,
  );

  if (!horario) return true;
  const horaMin = franjaHora + ':00';
  return horaMin >= horario.horaInicio && horaMin < horario.horaFin;
};

const obtenerClaseEstadoCita = (estado: string) => {
  switch (estado) {
    case 'CONFIRMADA':
      return 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200';
    case 'COMPLETADA':
      return 'bg-sky-950/80 border-sky-500/40 text-sky-200';
    case 'PENDIENTE_PAGO':
      return 'bg-amber-950/80 border-amber-500/40 text-amber-200';
    case 'CANCELADA':
      return 'bg-rose-950/80 border-rose-500/40 text-rose-300 opacity-60';
    case 'NO_SHOW':
      return 'bg-stone-900 border-stone-600 text-stone-300 opacity-60';
    default:
      return 'bg-surface-marketing border-border-marketing text-ink-marketing';
  }
};

const abrirDetalleCita = (cita: ReservaCalendarioAdminDto) => {
  citaSeleccionada.value = cita;
  peluqueroReasignarId.value = cita.peluqueroId;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';
  modalDetalleAbierto.value = true;
};

// Acciones Administrativas (T-067 / T-068)
const ejecutarReasignacion = async () => {
  if (!citaSeleccionada.value || !peluqueroReasignarId.value) return;
  guardandoReasignacion.value = true;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';

  try {
    const res = await fetch(`/api/admin/reservas/${citaSeleccionada.value.id}/reasignar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ peluqueroId: peluqueroReasignarId.value }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo reasignar el barbero.');
    }

    mensajeExitoAccion.value = 'Barbero reasignado exitosamente.';
    await cargarDatosCalendario();
    if (citaSeleccionada.value) {
      const peluquero = peluquerosDisponibles.value.find((p) => p.id === peluqueroReasignarId.value);
      citaSeleccionada.value.peluqueroId = peluqueroReasignarId.value;
      if (peluquero) citaSeleccionada.value.peluqueroNombre = peluquero.nombre;
    }
  } catch (err: any) {
    mensajeErrorAccion.value = err?.message || 'Error al reasignar barbero.';
  } finally {
    guardandoReasignacion.value = false;
  }
};

const ejecutarCancelacion = async () => {
  if (!citaSeleccionada.value) return;
  if (!confirm('¿Estás seguro de cancelar esta reserva? Liberará el horario en el calendario.')) return;

  procesandoAccion.value = true;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';

  try {
    const res = await fetch(`/api/admin/reservas/${citaSeleccionada.value.id}/cancelar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo cancelar la reserva.');
    }

    mensajeExitoAccion.value = 'Reserva cancelada correctamente.';
    if (citaSeleccionada.value) citaSeleccionada.value.estado = 'CANCELADA';
    await cargarDatosCalendario();
  } catch (err: any) {
    mensajeErrorAccion.value = err?.message || 'Error al cancelar la reserva.';
  } finally {
    procesandoAccion.value = false;
  }
};

const ejecutarReembolso = async () => {
  if (!citaSeleccionada.value) return;
  if (!confirm('¿Emitir el reembolso con la pasarela Culqi para esta reserva?')) return;

  procesandoAccion.value = true;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';

  try {
    const res = await fetch(`/api/admin/reservas/${citaSeleccionada.value.id}/reembolsar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ motivo: 'solicitud_comprador' }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo procesar el reembolso en Culqi.');
    }

    mensajeExitoAccion.value = 'Reembolso procesado exitosamente con Culqi.';
    if (citaSeleccionada.value && citaSeleccionada.value.pago) {
      citaSeleccionada.value.pago.estado = 'REEMBOLSADO';
    }
    await cargarDatosCalendario();
  } catch (err: any) {
    mensajeErrorAccion.value = err?.message || 'Error al reembolsar con Culqi.';
  } finally {
    procesandoAccion.value = false;
  }
};

onMounted(() => {
  cargarDatosCalendario();
});
</script>
