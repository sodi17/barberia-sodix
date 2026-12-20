<template>
  <AdminLayout>
    <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <!-- Encabezado de Página -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-marketing/60 pb-6">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-semibold uppercase tracking-wider mb-2">
            <Calendar class="w-3.5 h-3.5" />
            <span>F-34 / T-065 • Panel Administrativo</span>
          </div>
          <h1 class="text-3xl font-display font-bold tracking-tight text-ink-marketing">
            Gestión de Reservas
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Búsqueda global, historial y monitoreo de todas las citas y pagos del local.
          </p>
        </div>

        <!-- Botón de acceso rápido al Calendario Maestro y Nueva Reserva Manual -->
        <div class="flex items-center gap-3">
          <RouterLink
            to="/admin/calendario"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-surface-marketing border border-border-marketing hover:bg-white/5 text-ink-marketing transition-colors shadow-sm min-h-[44px]"
            data-test="link-ir-calendario"
          >
            <CalendarDays class="w-4 h-4 text-accent" />
            <span>Ver Calendario</span>
          </RouterLink>

          <button
            type="button"
            @click="abrirModalCrear"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-accent hover:bg-accent/90 text-bg-marketing transition-all shadow-md min-h-[44px] cursor-pointer"
            data-test="btn-nueva-reserva-manual"
            data-testid="btn-nueva-reserva-manual"
          >
            <Plus class="w-4 h-4" />
            <span>Nueva Reserva Manual</span>
          </button>
        </div>
      </div>

      <!-- Barra de Métricas Resumen -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3" data-testid="metricas-reservas">
        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-3.5 shadow-sm space-y-1">
          <p class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider">Total Citas</p>
          <p class="text-xl font-bold font-display text-ink-marketing" data-test="metrica-total">
            {{ resumenData.total }}
          </p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-3.5 shadow-sm space-y-1">
          <p class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider">Confirmadas</p>
          <p class="text-xl font-bold font-display text-emerald-400" data-test="metrica-confirmadas">
            {{ resumenData.confirmadas }}
          </p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-3.5 shadow-sm space-y-1">
          <p class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider">Pendientes</p>
          <p class="text-xl font-bold font-display text-amber-400" data-test="metrica-pendientes">
            {{ resumenData.pendientes }}
          </p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-3.5 shadow-sm space-y-1">
          <p class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider">Completadas</p>
          <p class="text-xl font-bold font-display text-sky-400" data-test="metrica-completadas">
            {{ resumenData.completadas }}
          </p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-3.5 shadow-sm space-y-1">
          <p class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider">Canceladas</p>
          <p class="text-xl font-bold font-display text-rose-400" data-test="metrica-canceladas">
            {{ resumenData.canceladas + resumenData.noShow }}
          </p>
        </div>

        <div class="bg-surface-marketing border border-border-marketing rounded-2xl p-3.5 shadow-sm space-y-1">
          <p class="text-[11px] font-semibold text-muted-marketing uppercase tracking-wider">Monto Total</p>
          <p class="text-xl font-bold font-display text-accent" data-test="metrica-monto">
            S/ {{ Number(resumenData.montoTotal || 0).toFixed(2) }}
          </p>
        </div>
      </div>

      <!-- Barra de Filtros Interactiva -->
      <div class="bg-surface-marketing border border-border-marketing rounded-3xl p-5 space-y-4 shadow-sm" data-test="filtros-reservas-card">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <!-- Búsqueda Textual -->
          <div class="relative">
            <Search class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-marketing" />
            <input
              type="text"
              v-model="filtroBusqueda"
              @keyup.enter="aplicarFiltros"
              placeholder="Buscar cliente, email, tel..."
              class="w-full bg-bg-marketing border border-border-marketing rounded-xl pl-10 pr-3 py-2 text-xs text-ink-marketing placeholder:text-muted-marketing/60 focus:outline-none focus:border-accent min-h-[42px]"
              data-test="input-busqueda"
              data-testid="input-busqueda-reservas"
            />
          </div>

          <!-- Filtro por Estado -->
          <div>
            <select
              v-model="filtroEstado"
              @change="aplicarFiltros"
              class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer min-h-[42px]"
              data-test="select-estado"
              data-testid="select-estado-reservas"
            >
              <option value="TODOS">Todos los Estados</option>
              <option value="CONFIRMADA">Confirmada</option>
              <option value="PENDIENTE_PAGO">Pendiente de Pago</option>
              <option value="COMPLETADA">Completada</option>
              <option value="CANCELADA">Cancelada</option>
              <option value="NO_SHOW">No Asistió</option>
            </select>
          </div>

          <!-- Filtro por Peluquero -->
          <div>
            <select
              v-model="filtroPeluqueroId"
              @change="aplicarFiltros"
              class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer min-h-[42px]"
              data-test="select-peluquero"
              data-testid="select-peluquero-reservas"
            >
              <option value="">Todos los Barberos</option>
              <option v-for="p in peluquerosDisponibles" :key="p.id" :value="p.id">
                {{ p.nombre }}
              </option>
            </select>
          </div>

          <!-- Orden -->
          <div>
            <select
              v-model="filtroOrden"
              @change="aplicarFiltros"
              class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent cursor-pointer min-h-[42px]"
              data-test="select-orden"
            >
              <option value="DESC">Más recientes primero</option>
              <option value="ASC">Más antiguas primero</option>
            </select>
          </div>
        </div>

        <!-- Rango de Fechas y Acciones Rápidas -->
        <div class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border-marketing/40">
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex items-center gap-1.5 text-xs text-muted-marketing font-medium">
              <span>Desde:</span>
              <input
                type="date"
                v-model="filtroFechaInicio"
                @change="aplicarFiltros"
                class="bg-bg-marketing border border-border-marketing rounded-xl px-2.5 py-1.5 text-xs text-ink-marketing font-mono focus:outline-none focus:border-accent cursor-pointer min-h-[38px]"
                data-test="input-fecha-desde"
              />
            </div>
            <div class="flex items-center gap-1.5 text-xs text-muted-marketing font-medium">
              <span>Hasta:</span>
              <input
                type="date"
                v-model="filtroFechaFin"
                @change="aplicarFiltros"
                class="bg-bg-marketing border border-border-marketing rounded-xl px-2.5 py-1.5 text-xs text-ink-marketing font-mono focus:outline-none focus:border-accent cursor-pointer min-h-[38px]"
                data-test="input-fecha-hasta"
              />
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="filtrarHoy"
              class="px-3 py-1.5 rounded-xl bg-surface-marketing hover:bg-white/5 border border-border-marketing text-xs font-semibold text-ink-marketing transition-colors cursor-pointer min-h-[38px]"
              data-test="btn-filtro-hoy"
            >
              Hoy
            </button>
            <button
              type="button"
              @click="limpiarFiltros"
              class="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors cursor-pointer min-h-[38px]"
              data-test="btn-limpiar-filtros"
            >
              Limpiar
            </button>
            <button
              type="button"
              @click="aplicarFiltros"
              class="px-4 py-1.5 rounded-xl bg-accent hover:bg-accent/90 text-bg-marketing text-xs font-bold transition-colors cursor-pointer min-h-[38px]"
              data-test="btn-buscar"
            >
              Buscar
            </button>
          </div>
        </div>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="py-20 text-center space-y-3" data-testid="cargando-reservas">
        <Loader2 class="w-8 h-8 text-accent animate-spin mx-auto" />
        <p class="text-xs text-muted-marketing font-medium">Cargando reservas...</p>
      </div>

      <!-- Estado de Error -->
      <div v-else-if="errorCarga" class="bg-surface-marketing border border-rose-500/30 rounded-3xl p-10 text-center space-y-4" data-testid="error-reservas">
        <AlertCircle class="w-10 h-10 text-rose-400 mx-auto" />
        <div class="space-y-1">
          <p class="text-base font-bold text-ink-marketing">Error al obtener las reservas</p>
          <p class="text-xs text-muted-marketing">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarReservas"
          class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-white/5 text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Reintentar</span>
        </button>
      </div>

      <!-- Listado de Reservas -->
      <div v-else class="space-y-4">
        <!-- Estado Vacío -->
        <div
          v-if="reservas.length === 0"
          class="bg-surface-marketing border border-border-marketing rounded-3xl p-12 text-center space-y-4"
          data-test="reservas-vacio"
        >
          <div class="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent mx-auto">
            <Calendar class="w-6 h-6" />
          </div>
          <div class="space-y-1">
            <h3 class="text-base font-bold text-ink-marketing">No se encontraron reservas</h3>
            <p class="text-xs text-muted-marketing">
              Intenta cambiando los términos de búsqueda o los filtros aplicados.
            </p>
          </div>
          <button
            type="button"
            @click="limpiarFiltros"
            class="px-4 py-2 rounded-xl bg-accent text-bg-marketing text-xs font-bold cursor-pointer hover:bg-accent/90 transition-all min-h-[44px]"
          >
            Ver todas las reservas
          </button>
        </div>

        <!-- Tabla Desktop (≥ md) -->
        <div v-else class="hidden md:block bg-surface-marketing border border-border-marketing rounded-3xl overflow-hidden shadow-sm" data-test="tabla-desktop-reservas">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="border-b border-border-marketing bg-bg-marketing/40 text-muted-marketing uppercase text-[10px] font-bold tracking-wider">
                <th class="py-3.5 px-4">Código</th>
                <th class="py-3.5 px-4">Fecha y Hora</th>
                <th class="py-3.5 px-4">Cliente</th>
                <th class="py-3.5 px-4">Barbero</th>
                <th class="py-3.5 px-4">Servicio</th>
                <th class="py-3.5 px-4">Precio / Pago</th>
                <th class="py-3.5 px-4">Estado</th>
                <th class="py-3.5 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border-marketing/40">
              <tr
                v-for="reserva in reservas"
                :key="reserva.id"
                class="hover:bg-white/[0.02] transition-colors"
                :data-test="`fila-reserva-${reserva.id}`"
              >
                <!-- Código -->
                <td class="py-3.5 px-4 font-mono font-bold text-accent">
                  {{ reserva.codigo }}
                </td>

                <!-- Fecha y Hora -->
                <td class="py-3.5 px-4 space-y-0.5">
                  <p class="font-bold text-ink-marketing">{{ reserva.fechaStr }}</p>
                  <p class="font-mono text-[11px] text-muted-marketing">{{ reserva.horaInicioStr }} - {{ reserva.horaFinStr }}</p>
                </td>

                <!-- Cliente -->
                <td class="py-3.5 px-4 space-y-0.5">
                  <p class="font-bold text-ink-marketing">{{ reserva.clienteNombre }}</p>
                  <p class="text-[11px] text-muted-marketing truncate max-w-[150px]">{{ reserva.clienteEmail }}</p>
                  <p v-if="reserva.clienteTelefono" class="text-[10px] font-mono text-muted-marketing">{{ reserva.clienteTelefono }}</p>
                </td>

                <!-- Barbero -->
                <td class="py-3.5 px-4">
                  <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded-full bg-accent/15 flex items-center justify-center text-[10px] font-bold text-accent shrink-0">
                      {{ reserva.peluqueroNombre.charAt(0).toUpperCase() }}
                    </div>
                    <span class="font-medium text-ink-marketing truncate max-w-[130px]">{{ reserva.peluqueroNombre }}</span>
                  </div>
                </td>

                <!-- Servicio -->
                <td class="py-3.5 px-4 space-y-0.5">
                  <p class="font-medium text-ink-marketing">{{ reserva.servicioNombre }}</p>
                  <p class="text-[10px] text-muted-marketing">{{ reserva.duracionMinutos }} min</p>
                </td>

                <!-- Precio / Pago -->
                <td class="py-3.5 px-4 space-y-0.5">
                  <p class="font-display font-bold text-ink-marketing">S/ {{ Number(reserva.precioSnapshot).toFixed(2) }}</p>
                  <p v-if="reserva.pago" class="text-[10px] font-mono text-emerald-400">
                    Abono: S/ {{ Number(reserva.pago.montoAbono).toFixed(2) }}
                  </p>
                </td>

                <!-- Estado -->
                <td class="py-3.5 px-4">
                  <ReservaEstadoBadge :estado="reserva.estado" />
                </td>

                <!-- Acción -->
                <td class="py-3.5 px-4 text-right">
                  <button
                    type="button"
                    @click="abrirDetalle(reserva)"
                    class="px-3 py-1.5 rounded-xl bg-surface-marketing border border-border-marketing hover:bg-white/10 text-ink-marketing text-xs font-semibold cursor-pointer transition-all min-h-[36px]"
                    :data-test="`btn-detalle-${reserva.id}`"
                  >
                    Detalle
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Cards Mobile (< md) -->
        <div class="block md:hidden space-y-3" data-test="cards-mobile-reservas">
          <div
            v-for="reserva in reservas"
            :key="`mobile-${reserva.id}`"
            class="bg-surface-marketing border border-border-marketing rounded-2xl p-4 space-y-3 shadow-sm"
            :data-test="`card-mobile-${reserva.id}`"
          >
            <div class="flex items-center justify-between pb-2 border-b border-border-marketing/60">
              <span class="font-mono font-bold text-xs text-accent">{{ reserva.codigo }}</span>
              <ReservaEstadoBadge :estado="reserva.estado" />
            </div>

            <div class="space-y-1.5 text-xs">
              <div class="flex justify-between">
                <span class="text-muted-marketing">Cliente:</span>
                <span class="font-bold text-ink-marketing text-right">{{ reserva.clienteNombre }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted-marketing">Barbero:</span>
                <span class="font-medium text-ink-marketing text-right">{{ reserva.peluqueroNombre }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted-marketing">Servicio:</span>
                <span class="text-ink-marketing text-right">{{ reserva.servicioNombre }} ({{ reserva.duracionMinutos }} min)</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted-marketing">Fecha y Hora:</span>
                <span class="font-mono font-bold text-ink-marketing text-right">{{ reserva.fechaStr }} {{ reserva.horaInicioStr }}</span>
              </div>
              <div class="flex justify-between items-center pt-1 border-t border-border-marketing/40">
                <span class="text-muted-marketing font-bold">Total:</span>
                <span class="font-display font-bold text-sm text-accent">S/ {{ Number(reserva.precioSnapshot).toFixed(2) }}</span>
              </div>
            </div>

            <button
              type="button"
              @click="abrirDetalle(reserva)"
              class="w-full py-2.5 rounded-xl bg-surface-marketing border border-border-marketing hover:bg-white/5 text-ink-marketing text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
            >
              Ver Detalle Completo
            </button>
          </div>
        </div>

        <!-- Paginación -->
        <div v-if="totalPaginas > 1" class="flex items-center justify-between bg-surface-marketing border border-border-marketing rounded-2xl px-4 py-3 shadow-sm">
          <p class="text-xs text-muted-marketing font-medium">
            Mostrando página <span class="font-bold text-ink-marketing">{{ paginaActual }}</span> de <span class="font-bold text-ink-marketing">{{ totalPaginas }}</span> ({{ totalRegistros }} citas)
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

    <!-- Modal Detalle de Reserva -->
    <div
      v-if="modalAbierto && reservaSeleccionada"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      data-test="modal-detalle-reserva"
    >
      <div class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative">
        <button
          type="button"
          @click="modalAbierto = false"
          class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          data-test="btn-cerrar-modal"
        >
          <X class="w-5 h-5" />
        </button>

        <div class="space-y-1 pr-8">
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
            <Calendar class="w-4 h-4 text-accent" />
            <span>Detalle Administrativo</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold">
            Reserva {{ reservaSeleccionada.codigo }}
          </h2>
        </div>

        <div class="space-y-4 text-xs">
          <!-- Estado -->
          <div class="flex items-center justify-between p-3 rounded-xl bg-bg-marketing border border-border-marketing">
            <span class="font-bold text-muted-marketing uppercase tracking-wider">Estado de la Cita:</span>
            <ReservaEstadoBadge :estado="reservaSeleccionada.estado" />
          </div>

          <!-- Información del Cliente -->
          <div class="bg-bg-marketing border border-border-marketing rounded-2xl p-4 space-y-1.5">
            <p class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Cliente</p>
            <p class="text-sm font-bold text-ink-marketing">{{ reservaSeleccionada.clienteNombre }}</p>
            <p class="text-muted-marketing font-mono">{{ reservaSeleccionada.clienteEmail }}</p>
            <p v-if="reservaSeleccionada.clienteTelefono" class="text-muted-marketing font-mono">{{ reservaSeleccionada.clienteTelefono }}</p>
          </div>

          <!-- Servicio y Peluquero -->
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-bg-marketing border border-border-marketing rounded-2xl p-3.5 space-y-1">
              <p class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Barbero</p>
              <p class="font-bold text-ink-marketing text-xs truncate">{{ reservaSeleccionada.peluqueroNombre }}</p>
              <p class="text-muted-marketing text-[10px] truncate">{{ reservaSeleccionada.peluqueroEmail }}</p>
            </div>

            <div class="bg-bg-marketing border border-border-marketing rounded-2xl p-3.5 space-y-1">
              <p class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Servicio</p>
              <p class="font-bold text-ink-marketing text-xs truncate">{{ reservaSeleccionada.servicioNombre }}</p>
              <p class="text-muted-marketing text-[11px]">{{ reservaSeleccionada.duracionMinutos }} min</p>
            </div>
          </div>

          <!-- Horario y Desglose Financiero -->
          <div class="bg-bg-marketing border border-border-marketing rounded-2xl p-4 space-y-2">
            <div class="flex justify-between items-center">
              <span class="text-muted-marketing">Fecha y Hora:</span>
              <span class="font-mono font-bold text-ink-marketing">
                {{ reservaSeleccionada.fechaStr }} ({{ reservaSeleccionada.horaInicioStr }} - {{ reservaSeleccionada.horaFinStr }})
              </span>
            </div>
            <div class="flex justify-between items-center border-t border-border-marketing/60 pt-2">
              <span class="text-muted-marketing font-bold">Precio Snapshot:</span>
              <span class="font-display font-bold text-base text-accent">S/ {{ Number(reservaSeleccionada.precioSnapshot).toFixed(2) }}</span>
            </div>
            <div v-if="reservaSeleccionada.pago" class="flex justify-between items-center text-[11px] text-muted-marketing pt-1 border-t border-border-marketing/40">
              <span>Abono Online: S/ {{ Number(reservaSeleccionada.pago.montoAbono).toFixed(2) }} ({{ reservaSeleccionada.pago.medioPago }})</span>
              <span>Saldo Local: S/ {{ Number(reservaSeleccionada.pago.saldoPendiente).toFixed(2) }}</span>
            </div>
            <div v-if="reservaSeleccionada.pago && (Number(reservaSeleccionada.pago.montoRetenido || 0) > 0 || Number(reservaSeleccionada.pago.montoReembolsado || 0) > 0)" class="pt-2 border-t border-border-marketing/40 text-[11px] space-y-1">
              <div v-if="Number(reservaSeleccionada.pago.montoRetenido || 0) > 0" class="flex justify-between text-rose-300">
                <span>Penalización Retenida:</span>
                <span class="font-bold">S/ {{ Number(reservaSeleccionada.pago.montoRetenido || 0).toFixed(2) }}</span>
              </div>
              <div v-if="Number(reservaSeleccionada.pago.montoReembolsado || 0) > 0" class="flex justify-between text-emerald-400">
                <span>Monto Reembolsado:</span>
                <span class="font-bold">S/ {{ Number(reservaSeleccionada.pago.montoReembolsado || 0).toFixed(2) }}</span>
              </div>
            </div>
          </div>

          <!-- Feedback de Notificaciones -->
          <div v-if="mensajeExitoAccion" class="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 font-semibold text-xs">
            {{ mensajeExitoAccion }}
          </div>
          <div v-if="mensajeErrorAccion" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 font-semibold text-xs">
            {{ mensajeErrorAccion }}
          </div>

          <!-- Sección: Registrar Cobro en Local -->
          <div
            v-if="
              (reservaSeleccionada.estado === 'CONFIRMADA' || reservaSeleccionada.estado === 'COMPLETADA') &&
              (!reservaSeleccionada.pago || Number(reservaSeleccionada.pago.saldoPendiente) > 0)
            "
            class="bg-emerald-500/5 border border-emerald-500/30 rounded-2xl p-4 space-y-2.5"
          >
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                Registrar Cobro en Barbería (Saldo: S/ {{ Number(reservaSeleccionada.pago ? reservaSeleccionada.pago.saldoPendiente : reservaSeleccionada.precioSnapshot).toFixed(2) }})
              </span>
            </div>
            <div class="flex items-center gap-2">
              <select
                v-model="medioCobroLocalForm"
                class="flex-1 bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent"
                :disabled="procesandoAccion"
              >
                <option value="EFECTIVO">Efectivo</option>
                <option value="YAPE">Yape</option>
                <option value="TARJETA">Tarjeta (POS)</option>
              </select>
              <button
                type="button"
                @click="ejecutarCobroLocal"
                :disabled="procesandoAccion"
                class="px-3.5 py-2 rounded-xl bg-emerald-500 text-bg-marketing font-bold text-xs hover:bg-emerald-400 disabled:opacity-40 transition-all cursor-pointer min-h-[38px]"
              >
                Registrar cobro
              </button>
            </div>
          </div>

          <!-- Sección T-067: Reasignar Barbero -->
          <div
            v-if="reservaSeleccionada.estado === 'CONFIRMADA' || reservaSeleccionada.estado === 'PENDIENTE_PAGO'"
            class="bg-bg-marketing border border-border-marketing/80 rounded-2xl p-4 space-y-2.5"
          >
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-bold text-muted-marketing uppercase tracking-wider">Reasignar Barbero (T-067)</span>
              <span v-if="guardandoReasignacion" class="text-[10px] text-accent animate-pulse font-medium">Reasignando...</span>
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
                :disabled="guardandoReasignacion || peluqueroReasignarId === reservaSeleccionada.peluqueroId"
                class="px-3.5 py-2 rounded-xl bg-accent text-bg-marketing font-bold text-xs hover:bg-accent/90 disabled:opacity-40 transition-all cursor-pointer min-h-[38px]"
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
              v-if="reservaSeleccionada.estado === 'CONFIRMADA' || reservaSeleccionada.estado === 'PENDIENTE_PAGO'"
              type="button"
              @click="ejecutarCancelacion"
              :disabled="procesandoAccion"
              class="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold transition-all disabled:opacity-40 cursor-pointer min-h-[40px]"
            >
              Cancelar Cita
            </button>

            <!-- Botón Reembolso Culqi (T-068) -->
            <button
              v-if="reservaSeleccionada.pago && reservaSeleccionada.pago.medioPago !== 'EFECTIVO' && reservaSeleccionada.pago.estado !== 'REEMBOLSADO' && reservaSeleccionada.pago.estado !== 'ANULADO'"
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
            @click="modalAbierto = false"
            class="px-5 py-2.5 rounded-xl text-xs font-bold text-ink-marketing bg-surface-marketing border border-border-marketing hover:bg-white/5 cursor-pointer min-h-[40px]"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>

    <!-- ============================================================== -->
    <!-- Modal: Crear Reserva Manual (T-066 / F-35 / F-42 / RN-17)      -->
    <!-- ============================================================== -->
    <div
      v-if="modalCrearAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      data-testid="modal-crear-reserva-manual"
    >
      <div class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          @click="modalCrearAbierto = false"
          class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          <X class="w-5 h-5" />
        </button>

        <div class="space-y-1 pr-8">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-semibold uppercase tracking-wider">
            <Plus class="w-3.5 h-3.5" />
            <span>F-35 / T-066 • Reserva Telefónica / Local</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold">
            Nueva Reserva Manual
          </h2>
          <p class="text-xs text-muted-marketing">
            Agenda una cita para un cliente y opcionalmente cobra en el local o en efectivo.
          </p>
        </div>

        <!-- Feedback de Error -->
        <div v-if="errorCrearForm" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 font-semibold text-xs">
          {{ errorCrearForm }}
        </div>

        <form @submit.prevent="guardarReservaManual" class="space-y-4 text-xs">
          <!-- Tipo de Cliente: Existente o Nuevo -->
          <div class="space-y-2">
            <label class="font-semibold text-muted-marketing block">Tipo de Cliente *</label>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                @click="tipoClienteForm = 'NUEVO'"
                class="py-2 px-3 rounded-xl border text-xs font-bold transition-all"
                :class="tipoClienteForm === 'NUEVO' ? 'bg-accent text-bg-marketing border-accent' : 'bg-bg-marketing border-border-marketing text-muted-marketing'"
              >
                + Nuevo Cliente
              </button>
              <button
                type="button"
                @click="tipoClienteForm = 'EXISTENTE'"
                class="py-2 px-3 rounded-xl border text-xs font-bold transition-all"
                :class="tipoClienteForm === 'EXISTENTE' ? 'bg-accent text-bg-marketing border-accent' : 'bg-bg-marketing border-border-marketing text-muted-marketing'"
              >
                Cliente Existente (ID)
              </button>
            </div>
          </div>

          <!-- Campos Nuevo Cliente -->
          <div v-if="tipoClienteForm === 'NUEVO'" class="space-y-3 bg-bg-marketing p-4 rounded-2xl border border-border-marketing/80">
            <div>
              <label class="font-semibold text-muted-marketing block mb-1">Nombre Completo *</label>
              <input
                type="text"
                v-model="formNuevoCliente.nombre"
                required
                placeholder="Ej. Carlos Mendoza"
                class="w-full bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label class="font-semibold text-muted-marketing block mb-1">Correo Electrónico *</label>
              <input
                type="email"
                v-model="formNuevoCliente.email"
                required
                placeholder="carlos@correo.com"
                class="w-full bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs font-mono focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label class="font-semibold text-muted-marketing block mb-1">Teléfono (Opcional)</label>
              <input
                type="tel"
                v-model="formNuevoCliente.telefono"
                placeholder="987654321"
                class="w-full bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs font-mono focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <!-- Campo Cliente Existente -->
          <div v-else class="bg-bg-marketing p-4 rounded-2xl border border-border-marketing/80">
            <label class="font-semibold text-muted-marketing block mb-1">ID o UUID del Cliente *</label>
            <input
              type="text"
              v-model="clienteIdExistente"
              required
              placeholder="UUID de usuario (ej. 3e2affd0-...)"
              class="w-full bg-surface-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs font-mono focus:outline-none focus:border-accent"
            />
          </div>

          <!-- Selección de Servicio y Barbero -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="font-semibold text-muted-marketing block mb-1">Servicio *</label>
              <select
                v-model="servicioSeleccionadoId"
                required
                class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs focus:outline-none focus:border-accent"
              >
                <option value="" disabled>Selecciona servicio</option>
                <option v-for="s in serviciosDisponibles" :key="s.id" :value="s.id">
                  {{ s.nombre }} (S/ {{ Number(s.precio).toFixed(2) }})
                </option>
              </select>
            </div>

            <div>
              <label class="font-semibold text-muted-marketing block mb-1">Barbero *</label>
              <select
                v-model="peluqueroSeleccionadoId"
                required
                class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs focus:outline-none focus:border-accent"
              >
                <option value="" disabled>Selecciona barbero</option>
                <option v-for="p in peluquerosDisponibles" :key="p.id" :value="p.id">
                  {{ p.nombre }}
                </option>
              </select>
            </div>
          </div>

          <!-- Fecha y Hora -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="font-semibold text-muted-marketing block mb-1">Fecha de la Cita *</label>
              <input
                type="date"
                v-model="fechaCitaForm"
                required
                class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs font-mono focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label class="font-semibold text-muted-marketing block mb-1">Hora (HH:mm) *</label>
              <input
                type="time"
                v-model="horaCitaForm"
                required
                class="w-full bg-bg-marketing border border-border-marketing rounded-xl px-3 py-2 text-ink-marketing text-xs font-mono focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <!-- Cobro en Efectivo / Local (F-42, RN-17) -->
          <div class="p-3.5 bg-bg-marketing border border-border-marketing rounded-2xl space-y-3">
            <label class="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                v-model="pagoEnLocalForm"
                class="w-4 h-4 rounded border-border-marketing text-accent focus:ring-accent accent-accent"
              />
              <span class="font-bold text-ink-marketing">Gestionar pago en la barbería (sin pasarela web)</span>
            </label>

            <div v-if="pagoEnLocalForm" class="pl-6 space-y-2.5">
              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  @click="cobrarAlCrearForm = true"
                  class="py-2 px-3 rounded-xl text-[11px] font-bold border transition-all cursor-pointer"
                  :class="cobrarAlCrearForm ? 'bg-accent text-bg-marketing border-accent' : 'bg-surface-marketing text-ink-marketing border-border-marketing'"
                >
                  Cobra ahora
                </button>
                <button
                  type="button"
                  @click="cobrarAlCrearForm = false"
                  class="py-2 px-3 rounded-xl text-[11px] font-bold border transition-all cursor-pointer"
                  :class="!cobrarAlCrearForm ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-surface-marketing text-ink-marketing border-border-marketing'"
                >
                  Paga al llegar
                </button>
              </div>

              <div v-if="cobrarAlCrearForm" class="grid grid-cols-3 gap-2">
                <button
                  v-for="m in (['EFECTIVO', 'YAPE', 'TARJETA'] as const)"
                  :key="m"
                  type="button"
                  @click="medioPagoCreacionForm = m"
                  class="py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-all cursor-pointer"
                  :class="medioPagoCreacionForm === m ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' : 'bg-surface-marketing text-muted-marketing border-border-marketing'"
                >
                  {{ m }}
                </button>
              </div>
              <p v-else class="text-[11px] text-amber-300/90">
                La cita queda CONFIRMADA con saldo pendiente para cobrarla en Caja cuando llegue el cliente.
              </p>
            </div>
            <p v-else class="text-[11px] text-muted-marketing pl-6">
              Crea la cita en PENDIENTE_PAGO para que el cliente pague por la web (expira si no paga a tiempo).
            </p>
          </div>

          <!-- Botones de Acción -->
          <div class="pt-3 border-t border-border-marketing/60 flex justify-end gap-2">
            <button
              type="button"
              @click="modalCrearAbierto = false"
              class="px-4 py-2 rounded-xl text-xs font-bold text-ink-marketing bg-surface-marketing border border-border-marketing hover:bg-white/5 cursor-pointer min-h-[42px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="guardandoCreacion"
              class="px-5 py-2 rounded-xl bg-accent hover:bg-accent/90 text-bg-marketing font-bold text-xs transition-all shadow-md disabled:opacity-40 cursor-pointer min-h-[42px] flex items-center gap-2"
            >
              <Loader2 v-if="guardandoCreacion" class="w-4 h-4 animate-spin" />
              <span>Guardar Reserva</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import {
  Calendar,
  CalendarDays,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Loader2,
  Plus,
  X,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import ReservaEstadoBadge from '../components/ReservaEstadoBadge.vue';
import type {
  ItemReservaAdminDto,
  ResumenReservasAdminDto,
  PeluqueroCalendarioAdminDto,
} from '@barberia-sodix/shared';

const cargando = ref(true);
const errorCarga = ref(false);
const errorMensaje = ref('');

const reservas = ref<ItemReservaAdminDto[]>([]);
const peluquerosDisponibles = ref<PeluqueroCalendarioAdminDto[]>([]);
const serviciosDisponibles = ref<Array<{ id: string; nombre: string; precio: number }>>([]);

const totalRegistros = ref(0);
const paginaActual = ref(1);
const totalPaginas = ref(1);
const limitePorPagina = ref(20);

const resumenData = ref<ResumenReservasAdminDto>({
  total: 0,
  pendientes: 0,
  confirmadas: 0,
  completadas: 0,
  canceladas: 0,
  noShow: 0,
  montoTotal: 0,
});

// Filtros
const filtroBusqueda = ref('');
const filtroEstado = ref('TODOS');
const filtroPeluqueroId = ref('');
const filtroFechaInicio = ref('');
const filtroFechaFin = ref('');
const filtroOrden = ref<'DESC' | 'ASC'>('DESC');

// Modal Detalle & Acciones (T-067 / T-068)
const modalAbierto = ref(false);
const reservaSeleccionada = ref<ItemReservaAdminDto | null>(null);
const peluqueroReasignarId = ref<string>('');
const guardandoReasignacion = ref(false);
const procesandoAccion = ref(false);
const mensajeExitoAccion = ref('');
const mensajeErrorAccion = ref('');

// Modal Crear Reserva Manual (T-066)
const modalCrearAbierto = ref(false);
const guardandoCreacion = ref(false);
const errorCrearForm = ref('');
const tipoClienteForm = ref<'NUEVO' | 'EXISTENTE'>('NUEVO');
const clienteIdExistente = ref('');
const formNuevoCliente = ref({
  nombre: '',
  email: '',
  telefono: '',
});
const servicioSeleccionadoId = ref('');
const peluqueroSeleccionadoId = ref('');
const fechaCitaForm = ref(new Date().toISOString().slice(0, 10));
const horaCitaForm = ref('10:00');
const pagoEnLocalForm = ref(true);
const cobrarAlCrearForm = ref(true);
const medioPagoCreacionForm = ref<'EFECTIVO' | 'YAPE' | 'TARJETA'>('EFECTIVO');
const medioCobroLocalForm = ref<'EFECTIVO' | 'YAPE' | 'TARJETA'>('EFECTIVO');

const cargarPeluqueros = async () => {
  try {
    const res = await fetch('/api/peluqueros');
    if (res.ok) {
      const data = await res.json();
      peluquerosDisponibles.value = data;
    }
  } catch {
    // Si falla la carga de peluqueros para el dropdown, no bloquea el listado
  }
};

const cargarServicios = async () => {
  try {
    const res = await fetch('/api/servicios');
    if (res.ok) {
      const data = await res.json();
      serviciosDisponibles.value = data;
    }
  } catch {
    // Silencioso
  }
};

const cargarReservas = async () => {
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
    if (filtroPeluqueroId.value) {
      params.set('peluqueroId', filtroPeluqueroId.value);
    }
    if (filtroFechaInicio.value) {
      params.set('desde', filtroFechaInicio.value);
    }
    if (filtroFechaFin.value) {
      params.set('hasta', filtroFechaFin.value);
    }
    params.set('orden', filtroOrden.value);
    params.set('pagina', paginaActual.value.toString());
    params.set('limite', limitePorPagina.value.toString());

    const res = await fetch(`/api/admin/reservas?${params.toString()}`);
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al obtener el listado de reservas.');
    }

    reservas.value = data.reservas || [];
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
  cargarReservas();
};

const limpiarFiltros = () => {
  filtroBusqueda.value = '';
  filtroEstado.value = 'TODOS';
  filtroPeluqueroId.value = '';
  filtroFechaInicio.value = '';
  filtroFechaFin.value = '';
  filtroOrden.value = 'DESC';
  paginaActual.value = 1;
  cargarReservas();
};

const filtrarHoy = () => {
  const hoy = new Date().toISOString().slice(0, 10);
  filtroFechaInicio.value = hoy;
  filtroFechaFin.value = hoy;
  paginaActual.value = 1;
  cargarReservas();
};

const cambiarPagina = (nuevaPagina: number) => {
  if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas.value) {
    paginaActual.value = nuevaPagina;
    cargarReservas();
  }
};

const abrirDetalle = (reserva: ItemReservaAdminDto) => {
  reservaSeleccionada.value = reserva;
  peluqueroReasignarId.value = reserva.peluqueroId;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';
  modalAbierto.value = true;
};

// Acciones Administrativas (T-067 / T-068)
const ejecutarReasignacion = async () => {
  if (!reservaSeleccionada.value || !peluqueroReasignarId.value) return;
  guardandoReasignacion.value = true;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';

  try {
    const res = await fetch(`/api/admin/reservas/${reservaSeleccionada.value.id}/reasignar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ peluqueroId: peluqueroReasignarId.value }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo reasignar el barbero.');
    }

    mensajeExitoAccion.value = 'Barbero reasignado exitosamente.';
    await cargarReservas();
    if (reservaSeleccionada.value) {
      const peluquero = peluquerosDisponibles.value.find((p) => p.id === peluqueroReasignarId.value);
      reservaSeleccionada.value.peluqueroId = peluqueroReasignarId.value;
      if (peluquero) reservaSeleccionada.value.peluqueroNombre = peluquero.nombre;
    }
  } catch (err: any) {
    mensajeErrorAccion.value = err?.message || 'Error al reasignar barbero.';
  } finally {
    guardandoReasignacion.value = false;
  }
};

const ejecutarCancelacion = async () => {
  if (!reservaSeleccionada.value) return;
  if (!confirm('¿Estás seguro de cancelar esta reserva? Liberará el horario en el calendario.')) return;

  procesandoAccion.value = true;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';

  try {
    const res = await fetch(`/api/admin/reservas/${reservaSeleccionada.value.id}/cancelar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo cancelar la reserva.');
    }

    mensajeExitoAccion.value = 'Reserva cancelada correctamente.';
    if (reservaSeleccionada.value) reservaSeleccionada.value.estado = 'CANCELADA';
    await cargarReservas();
  } catch (err: any) {
    mensajeErrorAccion.value = err?.message || 'Error al cancelar la reserva.';
  } finally {
    procesandoAccion.value = false;
  }
};

const ejecutarReembolso = async () => {
  if (!reservaSeleccionada.value) return;
  if (!confirm('¿Emitir el reembolso con la pasarela Culqi para esta reserva?')) return;

  procesandoAccion.value = true;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';

  try {
    const res = await fetch(`/api/admin/reservas/${reservaSeleccionada.value.id}/reembolsar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ motivo: 'solicitud_comprador' }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo procesar el reembolso en Culqi.');
    }

    mensajeExitoAccion.value = 'Reembolso procesado exitosamente con Culqi.';
    if (reservaSeleccionada.value && reservaSeleccionada.value.pago) {
      reservaSeleccionada.value.pago.estado = 'REEMBOLSADO';
    }
    await cargarReservas();
  } catch (err: any) {
    mensajeErrorAccion.value = err?.message || 'Error al reembolsar con Culqi.';
  } finally {
    procesandoAccion.value = false;
  }
};

const ejecutarCobroLocal = async () => {
  if (!reservaSeleccionada.value) return;

  procesandoAccion.value = true;
  mensajeExitoAccion.value = '';
  mensajeErrorAccion.value = '';

  try {
    const res = await fetch(`/api/admin/reservas/${reservaSeleccionada.value.id}/cobrar-local`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ medioPago: medioCobroLocalForm.value }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo registrar el cobro en local.');
    }

    mensajeExitoAccion.value = `Cobro registrado exitosamente en ${medioCobroLocalForm.value}.`;
    if (data?.reserva) {
      reservaSeleccionada.value = data.reserva;
    }
    await cargarReservas();
  } catch (err: any) {
    mensajeErrorAccion.value = err?.message || 'Error al registrar el cobro.';
  } finally {
    procesandoAccion.value = false;
  }
};

// Crear Reserva Manual (T-066)
const abrirModalCrear = () => {
  errorCrearForm.value = '';
  tipoClienteForm.value = 'NUEVO';
  clienteIdExistente.value = '';
  formNuevoCliente.value = { nombre: '', email: '', telefono: '' };
  if (!servicioSeleccionadoId.value && serviciosDisponibles.value.length > 0) {
    servicioSeleccionadoId.value = serviciosDisponibles.value[0]?.id || '';
  }
  if (!peluqueroSeleccionadoId.value && peluquerosDisponibles.value.length > 0) {
    peluqueroSeleccionadoId.value = peluquerosDisponibles.value[0]?.id || '';
  }
  modalCrearAbierto.value = true;
};

const guardarReservaManual = async () => {
  errorCrearForm.value = '';
  if (!servicioSeleccionadoId.value || !peluqueroSeleccionadoId.value || !fechaCitaForm.value || !horaCitaForm.value) {
    errorCrearForm.value = 'Por favor complete todos los campos obligatorios.';
    return;
  }

  // Convertir fecha y hora Lima a ISO string
  const fechaHoraIso = `${fechaCitaForm.value}T${horaCitaForm.value}:00-05:00`;
  const fechaHoraInicio = new Date(fechaHoraIso).toISOString();

  const payload: any = {
    peluqueroId: peluqueroSeleccionadoId.value,
    servicioId: servicioSeleccionadoId.value,
    fechaHoraInicio,
    pagoEnLocal: pagoEnLocalForm.value,
    cobrarAlCrear: cobrarAlCrearForm.value,
    medioPago: medioPagoCreacionForm.value,
  };

  if (tipoClienteForm.value === 'NUEVO') {
    payload.nuevoCliente = {
      nombre: formNuevoCliente.value.nombre.trim(),
      email: formNuevoCliente.value.email.trim().toLowerCase(),
      telefono: formNuevoCliente.value.telefono.trim() || undefined,
    };
  } else {
    payload.clienteId = clienteIdExistente.value.trim();
  }

  guardandoCreacion.value = true;

  try {
    const res = await fetch('/api/admin/reservas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al registrar la reserva manual.');
    }

    modalCrearAbierto.value = false;
    await cargarReservas();
  } catch (err: any) {
    errorCrearForm.value = err?.message || 'Error al conectar con el servidor.';
  } finally {
    guardandoCreacion.value = false;
  }
};

onMounted(() => {
  cargarPeluqueros();
  cargarServicios();
  cargarReservas();
});
</script>
