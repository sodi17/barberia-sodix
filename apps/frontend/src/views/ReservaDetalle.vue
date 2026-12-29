<template>
  <div class="min-h-screen bg-bg-marketing text-ink-marketing font-sans flex flex-col selection:bg-accent selection:text-bg-marketing">
    <!-- Header de la Aplicación -->
    <AppHeader />

    <main class="flex-1 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto w-full">
      <!-- Botón Volver -->
      <div class="mb-6">
        <router-link
          :to="tenantStore.tenantPath('/mis-reservas')"
          class="inline-flex items-center gap-2 text-sm font-semibold text-muted-marketing hover:text-accent transition-colors cursor-pointer"
          data-testid="btn-volver-mis-reservas"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span>Volver a Mis Reservas</span>
        </router-link>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="bg-surface-marketing/50 border border-border-marketing rounded-3xl p-8 animate-pulse space-y-6" data-testid="esqueleto-carga">
        <div class="h-8 bg-surface-marketing rounded-lg w-2/3"></div>
        <div class="h-4 bg-surface-marketing rounded-lg w-1/3"></div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6">
          <div class="h-28 bg-surface-marketing rounded-2xl"></div>
          <div class="h-28 bg-surface-marketing rounded-2xl"></div>
          <div class="h-28 bg-surface-marketing rounded-2xl"></div>
        </div>
      </div>

      <!-- Estado de Error (403 / 404 / 500) -->
      <div
        v-else-if="error"
        class="bg-rose-500/10 border border-rose-500/30 rounded-3xl p-8 sm:p-12 text-center max-w-lg mx-auto space-y-5"
        data-testid="estado-error"
      >
        <div class="w-16 h-16 rounded-full bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div>
          <h2 class="font-display text-2xl sm:text-3xl text-ink-marketing tracking-wider uppercase font-bold" data-testid="error-titulo">
            {{ errorMensaje }}
          </h2>
          <p class="text-sm text-muted-marketing mt-2">
            No fue posible acceder a los datos de esta reserva. Verifica tus permisos o comunícate con el local.
          </p>
        </div>
        <router-link
          :to="tenantStore.tenantPath('/mis-reservas')"
          class="inline-block bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
        >
          Volver a Mis Reservas
        </router-link>
      </div>

      <!-- Detalle de la Reserva -->
      <div
        v-else-if="reserva"
        class="bg-surface-marketing border border-border-marketing/90 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl relative overflow-hidden"
        data-testid="contenedor-detalle-reserva"
      >
        <!-- Borde decorativo de marca -->
        <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-accent via-primary to-emerald-400"></div>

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
            class="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 flex items-center justify-between shadow-xl"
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

        <!-- Encabezado de la Reserva -->
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-border-marketing/70 pb-6">
          <div>
            <div class="flex flex-wrap items-center gap-3">
              <span class="text-xs font-mono font-bold bg-accent/15 text-accent px-3 py-1 rounded-full border border-accent/30" data-testid="reserva-id-tag">
                #{{ reserva.id.slice(0, 8).toUpperCase() }}
              </span>
              <span class="text-xs text-muted-marketing">ID Reserva</span>
              <span v-if="reserva.createdAt" class="text-xs text-zinc-400 border-l border-border-marketing/60 pl-3 flex items-center gap-1.5" data-testid="reserva-creada-fecha">
                <svg class="w-3.5 h-3.5 text-accent/80 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Solicitada: <strong>{{ formatearFechaHoraCompleta(reserva.createdAt) }}</strong></span>
              </span>
              <span v-if="reserva.reprogramadaAt" class="text-xs text-accent border-l border-border-marketing/60 pl-3 flex items-center gap-1.5 bg-accent/10 px-2 py-0.5 rounded-md" data-testid="reserva-reprogramada-fecha">
                <svg class="w-3.5 h-3.5 text-accent shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Reprogramada: <strong>{{ formatearFechaHoraCompleta(reserva.reprogramadaAt) }}</strong></span>
              </span>
            </div>
            <h1 class="font-display text-3xl sm:text-4xl text-ink-marketing tracking-wider uppercase font-bold mt-2" data-testid="reserva-servicio-nombre">
              {{ reserva.servicio.nombre }}
            </h1>
            <p v-if="reserva.servicio.descripcion" class="text-sm text-muted-marketing mt-1">
              {{ reserva.servicio.descripcion }}
            </p>
          </div>

          <div class="flex items-center gap-3 self-start sm:self-auto">
            <ReservaEstadoBadge :estado="reserva.estado" />
          </div>
        </div>

        <!-- Banner Explicativo si la cita está CANCELADA (Anulación vs Reembolso vs Falta de Pago) -->
        <div
          v-if="reserva.estado === 'CANCELADA'"
          class="rounded-2xl p-5 border text-xs sm:text-sm space-y-1.5"
          :class="['ANULADO', 'REEMBOLSADO'].includes(reserva.pago?.estado || '') ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200' : 'bg-rose-500/10 border-rose-500/30 text-rose-200'"
          data-testid="banner-reserva-cancelada-motivo"
        >
          <div class="flex items-center gap-2 font-bold text-sm sm:text-base">
            <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span v-if="reserva.pago?.estado === 'ANULADO'">Cita Cancelada — Retención de Fondos Liberada (Mismo Día)</span>
            <span v-else-if="reserva.pago?.estado === 'REEMBOLSADO'">Cita Cancelada con Reembolso Procesado</span>
            <span v-else>Cita Cancelada por Falta de Pago</span>
          </div>
          <p v-if="reserva.pago?.estado === 'ANULADO'" class="text-xs text-emerald-300/90 leading-relaxed">
            Esta cita fue cancelada el mismo día de la reserva. La retención de tu abono por <strong>S/ {{ Number(reserva.pago.montoAbono).toFixed(2) }}</strong> fue liberada inmediatamente en tu tarjeta sin generar cobro en tu estado de cuenta.
          </p>
          <p v-else-if="reserva.pago?.estado === 'REEMBOLSADO'" class="text-xs text-emerald-300/90 leading-relaxed">
            Esta cita fue cancelada a tiempo. Se emitió el reembolso automático del 100% de tu abono por <strong>S/ {{ Number(reserva.pago.montoAbono).toFixed(2) }}</strong> directamente a tu tarjeta o medio de pago original (reflejado en 3 a 15 días hábiles).
          </p>
          <p v-else class="text-xs text-rose-300/90 leading-relaxed">
            Esta reserva fue anulada automáticamente porque transcurrió la ventana de 10 minutos sin completar el pago del abono online. El horario fue liberado.
          </p>
        </div>

        <!-- Grilla de Información Principal (3 Columnas) -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <!-- Columna 1: Estilista -->
          <div class="bg-surface-marketing/60 border border-border-marketing/60 rounded-2xl p-5 space-y-3">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Estilista Asignado</span>
            <div class="flex items-center gap-3.5 pt-1">
              <img
                v-if="reserva.peluquero.fotoUrl"
                :src="reserva.peluquero.fotoUrl"
                :alt="reserva.peluquero.nombre"
                class="w-12 h-12 rounded-full object-cover border border-accent/30 shadow-sm"
              />
              <div
                v-else
                class="w-12 h-12 rounded-full bg-accent/20 border border-accent/40 text-accent font-bold flex items-center justify-center text-base shrink-0"
              >
                {{ reserva.peluquero.nombre.charAt(0) }}
              </div>
              <div>
                <h4 class="font-bold text-ink-marketing text-base" data-testid="reserva-peluquero-nombre">
                  {{ reserva.peluquero.nombre }}
                </h4>
                <p class="text-xs text-muted-marketing mt-0.5">
                  {{ reserva.peluquero.especialidad }}
                </p>
              </div>
            </div>
          </div>

          <!-- Columna 2: Fecha y Horario -->
          <div class="bg-surface-marketing/60 border border-border-marketing/60 rounded-2xl p-5 space-y-3">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Fecha y Horario</span>
            <div class="space-y-1 pt-1">
              <p class="font-bold text-accent text-base capitalize" data-testid="reserva-fecha">
                {{ formatearFecha(reserva.fechaHoraInicio) }}
              </p>
              <p class="text-sm text-ink-marketing font-semibold flex items-center gap-1.5" data-testid="reserva-horario">
                <svg class="w-4 h-4 text-accent shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{{ formatearHora(reserva.fechaHoraInicio) }} - {{ formatearHora(reserva.fechaHoraFin) }}</span>
              </p>
              <p class="text-xs text-muted-marketing pt-0.5">
                Duración: {{ reserva.duracionSnapshotMinutos }} min
              </p>
            </div>
          </div>

          <!-- Columna 3: Precio y Facturación -->
          <div class="bg-surface-marketing/60 border border-border-marketing/60 rounded-2xl p-5 space-y-3">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted-marketing">Precio del Servicio</span>
            <div class="space-y-1 pt-1">
              <div class="text-2xl font-bold font-display text-ink-marketing" data-testid="reserva-precio-total">
                S/ {{ Number(reserva.precioSnapshot).toFixed(2) }}
              </div>
              <p class="text-xs text-muted-marketing">
                Tarifa congelada al momento de la reserva
              </p>
            </div>
          </div>
        </div>

        <!-- Sección de Comprobante y Estado de Pago (F-17) -->
        <div class="bg-bg-marketing/70 border border-border-marketing/80 rounded-2xl p-6 space-y-5">
          <div class="flex items-center justify-between border-b border-border-marketing/60 pb-3">
            <div class="flex items-center gap-2">
              <svg class="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 class="font-bold text-base text-ink-marketing uppercase tracking-wider">
                Comprobante y Estado de Pago
              </h3>
            </div>
            <span
              v-if="reserva.pago"
              class="px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border"
              :class="[
                reserva.pago.estado === 'APROBADO'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              ]"
              data-testid="pago-estado-badge"
            >
              {{ reserva.pago.estado }}
            </span>
          </div>

          <!-- Si existe pago registrado -->
          <div v-if="reserva.pago" class="space-y-4 text-sm">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-2">
                <div v-if="reserva.createdAt" class="flex justify-between items-center text-xs">
                  <span class="text-muted-marketing">Fecha de Solicitud:</span>
                  <span class="font-medium text-ink-marketing" data-testid="pago-fecha-solicitud">
                    {{ formatearFechaHoraCompleta(reserva.createdAt) }}
                  </span>
                </div>
                <div v-if="reserva.reprogramadaAt" class="flex justify-between items-center text-xs">
                  <span class="text-accent font-medium">Fecha de Reprogramación:</span>
                  <span class="font-bold text-accent" data-testid="pago-fecha-reprogramacion">
                    {{ formatearFechaHoraCompleta(reserva.reprogramadaAt) }}
                  </span>
                </div>
                <div class="flex justify-between items-center text-xs">
                  <span class="text-muted-marketing">Medio de Pago:</span>
                  <span class="font-semibold text-ink-marketing" data-testid="pago-medio">
                    {{ reserva.pago.medioPago }}
                  </span>
                </div>
                <div class="flex justify-between items-center text-xs">
                  <span class="text-muted-marketing">Abono Realizado:</span>
                  <span class="font-bold text-emerald-400 text-sm" data-testid="pago-monto-abono">
                    S/ {{ Number(reserva.pago.montoAbono).toFixed(2) }}
                  </span>
                </div>
              </div>

              <div class="space-y-2 sm:border-l sm:border-border-marketing/60 sm:pl-4">
                <div class="flex justify-between items-center text-xs">
                  <span class="text-muted-marketing">Saldo en Local:</span>
                  <span
                    class="font-bold text-sm"
                    :class="Number(reserva.pago.saldoPendiente) > 0 ? 'text-accent' : 'text-zinc-400'"
                    data-testid="pago-saldo-pendiente"
                  >
                    S/ {{ Number(reserva.pago.saldoPendiente).toFixed(2) }}
                  </span>
                </div>
                <div v-if="reserva.pago.culqiChargeId" class="flex justify-between items-center text-xs">
                  <span class="text-muted-marketing">ID Transacción:</span>
                  <span class="font-mono text-xs text-muted-marketing" data-testid="pago-culqi-id">
                    {{ reserva.pago.culqiChargeId }}
                  </span>
                </div>
              </div>
            </div>

            <div
              v-if="Number(reserva.pago.saldoPendiente) === 0"
              class="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-center text-xs text-emerald-300 font-medium"
              data-testid="mensaje-pago-completo"
            >
              ✓ Abono al 100% completado. No tienes saldo pendiente a pagar en el local.
            </div>
            <div
              v-else
              class="bg-accent/10 border border-accent/20 rounded-xl p-3 text-xs text-accent font-medium flex items-center gap-2"
              data-testid="mensaje-saldo-local"
            >
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>El saldo restante de <strong>S/ {{ Number(reserva.pago.saldoPendiente).toFixed(2) }}</strong> se cancelará directamente en el local el día de tu cita.</span>
            </div>
          </div>

          <!-- Si no hay pago registrado todavía -->
          <div v-else class="text-center py-4 text-xs text-muted-marketing space-y-1" data-testid="sin-pago-mensaje">
            <p>No se encontró registro de pago para esta reserva.</p>
          </div>
        </div>

        <!-- Botones de Acción y Gestión de Cita (T-051 y T-052) -->
        <div class="space-y-4 pt-2">
          <!-- Opciones de Cancelar / Reprogramar si está CONFIRMADA y es FUTURA -->
          <div
            v-if="reserva.estado === 'CONFIRMADA' && esFutura(reserva.fechaHoraInicio)"
            class="bg-surface-marketing/80 border border-border-marketing/80 rounded-2xl p-5 space-y-3"
            data-testid="seccion-acciones-cita"
          >
            <div class="flex items-center justify-between">
              <div>
                <h4 class="font-bold text-sm text-ink-marketing">Gestión de tu Cita</h4>
                <p class="text-xs text-muted-marketing">
                  Puedes cancelar o reprogramar sin costo hasta 2 horas antes del inicio de tu turno.
                </p>
              </div>
            </div>

            <!-- Si faltan >= 2 horas: Botones activos -->
            <div v-if="puedeModificar(reserva.fechaHoraInicio)" class="flex flex-wrap items-center gap-3 pt-2">
              <button
                v-if="(reserva.contadorReprogramaciones ?? 0) < 1"
                type="button"
                @click="modalReprogramarAbierto = true"
                class="inline-flex items-center gap-2 text-xs font-bold text-bg-marketing bg-accent hover:bg-accent/90 transition-all py-2.5 px-4 rounded-xl shadow-md shadow-accent/20 cursor-pointer"
                data-testid="btn-reprogramar-detalle"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>Reprogramar Cita</span>
              </button>

              <div
                v-else
                class="inline-flex items-center gap-2 text-xs font-medium text-amber-300/90 bg-amber-500/10 border border-amber-500/20 py-2 px-3.5 rounded-xl"
                data-testid="aviso-limite-reprogramacion"
              >
                <svg class="w-4 h-4 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Límite de reprogramación alcanzado (1/1). Para cambios adicionales, contáctanos al local.</span>
              </div>

              <button
                type="button"
                @click="modalCancelarAbierto = true"
                class="inline-flex items-center gap-2 text-xs font-semibold text-rose-300 border border-rose-500/40 hover:bg-rose-500/15 transition-colors py-2.5 px-4 rounded-xl cursor-pointer"
                data-testid="btn-cancelar-detalle"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
                <span>Cancelar Cita (Reembolso)</span>
              </button>
            </div>

            <!-- Si faltan < 2 horas: Mensaje según ui.md §4.3 -->
            <div
              v-else
              class="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 text-xs text-amber-300 flex items-center gap-2.5"
              data-testid="aviso-plazo-detalle"
            >
              <svg class="w-5 h-5 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>Faltan menos de 2 horas para tu cita. Para cambios de último momento, por favor contáctanos directamente al local.</span>
            </div>
          </div>

          <!-- Si la cita ya pasó o fue completada: Tarjeta de Servicio Realizado -->
          <div
            v-else-if="reserva.estado === 'COMPLETADA' || (reserva.estado === 'CONFIRMADA' && esPasada(reserva.fechaHoraInicio))"
            class="bg-surface-marketing/80 border border-emerald-500/30 rounded-2xl p-5 space-y-3"
            data-testid="seccion-servicio-realizado"
          >
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h4 class="font-bold text-sm text-ink-marketing">Servicio Finalizado</h4>
                  <p class="text-xs text-muted-marketing">
                    Esta cita ya fue atendida. ¡Esperamos que hayas disfrutado tu experiencia en Barbería Sodix!
                  </p>
                </div>
              </div>

              <button
                type="button"
                @click="volverAReservar(reserva.servicioId)"
                class="inline-flex items-center justify-center gap-2 bg-accent hover:bg-accent/90 text-bg-marketing text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition-all cursor-pointer shrink-0"
                data-testid="btn-volver-reservar-detalle"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Volver a Reservar</span>
              </button>
            </div>
          </div>

          <!-- Botones de Navegación -->
          <div class="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-border-marketing/60">
            <router-link
              :to="tenantStore.tenantPath('/mis-reservas')"
              class="w-full sm:w-auto bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors text-center cursor-pointer"
              data-testid="btn-volver-mis-reservas"
            >
              Volver a Mis Reservas
            </router-link>

            <button
              type="button"
              @click="volverAReservar()"
              class="w-full sm:w-auto bg-primary hover:bg-primary-hover text-primary-foreground px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-md text-center cursor-pointer"
              data-testid="btn-agendar-otra-cita"
            >
              Agendar Otra Cita
            </button>
          </div>
        </div>
      </div>
    </main>

    <!-- Modales de Acción (T-051 y T-052) -->
    <ModalCancelarReserva
      v-if="reserva"
      :abierto="modalCancelarAbierto"
      :reserva-id="reserva.id"
      :servicio-nombre="reserva.servicio.nombre"
      :peluquero-nombre="reserva.peluquero.nombre"
      :fecha-hora-formateada="`${formatearFecha(reserva.fechaHoraInicio)} a las ${formatearHora(reserva.fechaHoraInicio)}`"
      :monto-abono="reserva.pago?.montoAbono || 0"
      :pago-aprobado="reserva.pago?.estado === 'APROBADO'"
      @cerrar="modalCancelarAbierto = false"
      @confirmada="onReservaCancelada"
    />

    <ModalReprogramarReserva
      v-if="reserva"
      :abierto="modalReprogramarAbierto"
      :reserva-id="reserva.id"
      :servicio-id="reserva.servicioId"
      :peluquero-id="reserva.peluqueroId"
      :servicio-nombre="reserva.servicio.nombre"
      :peluquero-nombre="reserva.peluquero.nombre"
      :fecha-hora-actual-formateada="`${formatearFecha(reserva.fechaHoraInicio)} a las ${formatearHora(reserva.fechaHoraInicio)}`"
      @cerrar="modalReprogramarAbierto = false"
      @reprogramada="onReservaReprogramada"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useReservaWizardStore } from '../stores/reservaWizard';
import { useTenantStore } from '../stores/tenant';
import AppHeader from '../components/AppHeader.vue';
import ReservaEstadoBadge from '../components/ReservaEstadoBadge.vue';
import ModalCancelarReserva from '../components/ModalCancelarReserva.vue';
import ModalReprogramarReserva from '../components/ModalReprogramarReserva.vue';

export interface ReservaDetalle {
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
  createdAt?: string;
  updatedAt?: string;
  servicio: {
    id: string;
    nombre: string;
    descripcion?: string;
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

const route = useRoute();
const router = useRouter();
const wizardStore = useReservaWizardStore();
const tenantStore = useTenantStore();
const cargando = ref(true);
const error = ref(false);
const errorMensaje = ref('No pudimos cargar la reserva');
const reserva = ref<ReservaDetalle | null>(null);

const modalCancelarAbierto = ref(false);
const modalReprogramarAbierto = ref(false);

const toastMensaje = ref<string | null>(null);
let toastTimer: any = null;

const mostrarToast = (mensaje: string) => {
  toastMensaje.value = mensaje;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMensaje.value = null;
  }, 5000);
};

const volverAReservar = (servicioId?: string) => {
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

const esFutura = (fechaHoraInicio: string): boolean => {
  if (!fechaHoraInicio) return false;
  return new Date(fechaHoraInicio).getTime() >= Date.now();
};

const puedeModificar = (fechaHoraInicio: string): boolean => {
  if (!fechaHoraInicio) return false;
  const inicioMs = new Date(fechaHoraInicio).getTime();
  const ahoraMs = Date.now();
  const dosHorasMs = 2 * 60 * 60 * 1000;
  return (inicioMs - ahoraMs) >= dosHorasMs;
};

const onReservaCancelada = () => {
  const monto = reserva.value?.pago?.montoAbono;
  if (monto && Number(monto) > 0) {
    mostrarToast(`Cita cancelada con éxito. Se reembolsaron S/ ${Number(monto).toFixed(2)} directamente a tu tarjeta.`);
  } else {
    mostrarToast('Cita cancelada con éxito.');
  }
  modalCancelarAbierto.value = false;
  cargarDetalle();
};

const onReservaReprogramada = () => {
  modalReprogramarAbierto.value = false;
  mostrarToast('Cita reprogramada con éxito.');
  cargarDetalle();
};

const cargarDetalle = async () => {
  const reservaId = route.params.id as string;
  if (!reservaId) {
    error.value = true;
    cargando.value = false;
    return;
  }

  try {
    cargando.value = true;
    error.value = false;
    const res = await fetch(`/api/reservas/${reservaId}`);

    if (res.status === 403) {
      errorMensaje.value = 'Acceso Denegado';
      throw new Error('No tienes permiso para ver esta reserva');
    }

    if (res.status === 404) {
      errorMensaje.value = 'Reserva No Encontrada';
      throw new Error('La reserva solicitada no existe');
    }

    if (!res.ok) {
      throw new Error('Error al cargar la reserva');
    }

    const data: ReservaDetalle = await res.json();
    reserva.value = data;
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
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const formatearFechaHoraCompleta = (isoString?: string): string => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;

  const dia = d.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dia} ${hh}:${mm}`;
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
  cargarDetalle();
});
</script>
