<template>
  <AdminLayout>
    <div class="py-8 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full space-y-8" data-testid="admin-empleados-view">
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
          <h1 class="font-display text-3xl sm:text-4xl text-ink-marketing tracking-wider uppercase font-bold" data-testid="titulo-admin-empleados">
            Equipo de Peluqueros
          </h1>
          <p class="text-sm text-muted-marketing mt-1">
            Gestiona el personal de la barbería, define credenciales de acceso, especialidades y disponibilidad.
          </p>
        </div>

        <button
          type="button"
          @click="abrirModalCreacion"
          class="inline-flex items-center justify-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2.5 rounded-2xl transition-all shadow-md shadow-accent/20 hover:shadow-accent/40 cursor-pointer text-sm self-start sm:self-auto"
          data-testid="btn-nuevo-empleado"
        >
          <UserPlus class="w-4 h-4 stroke-[2.5]" />
          <span>Nuevo Peluquero</span>
        </button>
      </div>

      <!-- Tarjetas de Métricas Rápidas -->
      <div class="grid grid-cols-2 lg:grid-cols-3 gap-4" data-testid="metricas-empleados">
        <div class="bg-surface-marketing/80 border border-border-marketing/80 p-4 rounded-2xl space-y-1">
          <div class="flex items-center justify-between text-muted-marketing text-xs font-medium">
            <span>Total Barberos</span>
            <Users class="w-4 h-4 text-accent" />
          </div>
          <p class="text-2xl font-display font-bold text-ink-marketing" data-testid="metrica-total">
            {{ empleados.length }}
          </p>
        </div>

        <div class="bg-surface-marketing/80 border border-border-marketing/80 p-4 rounded-2xl space-y-1">
          <div class="flex items-center justify-between text-muted-marketing text-xs font-medium">
            <span>Peluqueros Activos</span>
            <CheckCircle2 class="w-4 h-4 text-emerald-400" />
          </div>
          <p class="text-2xl font-display font-bold text-emerald-400" data-testid="metrica-activos">
            {{ totalActivos }}
          </p>
        </div>

        <div class="bg-surface-marketing/80 border border-border-marketing/80 p-4 rounded-2xl space-y-1 col-span-2 lg:col-span-1">
          <div class="flex items-center justify-between text-muted-marketing text-xs font-medium">
            <span>Inactivos / Licencia</span>
            <XCircle class="w-4 h-4 text-rose-400" />
          </div>
          <p class="text-2xl font-display font-bold text-rose-400" data-testid="metrica-inactivos">
            {{ totalInactivos }}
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
            placeholder="Buscar por nombre, email o especialidad..."
            class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-10 pr-4 py-2 text-xs text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent"
            data-testid="input-buscar-empleado"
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
            <option value="TODOS">Todos los Barberos</option>
            <option value="ACTIVOS">Solo Activos</option>
            <option value="INACTIVOS">Solo Inactivos</option>
          </select>
        </div>
      </div>

      <!-- Estado de Carga -->
      <div v-if="cargando" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="skeleton-empleados">
        <div v-for="i in 6" :key="i" class="h-52 bg-surface-marketing/50 border border-border-marketing rounded-2xl animate-pulse"></div>
      </div>

      <!-- Error de Carga -->
      <div v-else-if="errorCarga" class="bg-surface-marketing/40 border border-rose-500/30 rounded-3xl p-10 text-center space-y-4" data-testid="error-empleados">
        <AlertCircle class="w-10 h-10 text-rose-400 mx-auto" />
        <div class="space-y-1">
          <p class="text-base font-bold text-ink-marketing">No se pudo cargar la lista del personal</p>
          <p class="text-xs text-muted-marketing">{{ errorMensaje }}</p>
        </div>
        <button
          type="button"
          @click="cargarEmpleados"
          class="inline-flex items-center gap-2 bg-surface-marketing hover:bg-surface-marketing/80 text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>Reintentar</span>
        </button>
      </div>

      <!-- Sin Empleados Coincidentes -->
      <div v-else-if="empleadosFiltrados.length === 0" class="bg-surface-marketing/40 border border-border-marketing/60 rounded-3xl p-12 text-center space-y-3" data-testid="vacio-empleados">
        <Users class="w-10 h-10 text-muted-marketing mx-auto opacity-50" />
        <p class="text-base font-bold text-ink-marketing">No se encontraron peluqueros</p>
        <p class="text-xs text-muted-marketing">
          {{ empleados.length === 0 ? 'Aún no se ha registrado ningún peluquero en el sistema.' : 'No hay peluqueros que coincidan con los filtros aplicados.' }}
        </p>
        <button
          v-if="empleados.length === 0"
          type="button"
          @click="abrirModalCreacion"
          class="inline-flex items-center gap-1.5 text-xs font-bold text-accent bg-accent/10 border border-accent/30 px-3.5 py-1.5 rounded-xl hover:bg-accent/20 transition-colors cursor-pointer mt-2"
        >
          <UserPlus class="w-3.5 h-3.5" />
          <span>Registrar Primer Peluquero</span>
        </button>
      </div>

      <!-- Grid de Empleados / Peluqueros -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="lista-empleados">
        <div
          v-for="empleado in empleadosFiltrados"
          :key="empleado.id"
          class="bg-surface-marketing border border-border-marketing/80 hover:border-accent/40 rounded-2xl p-5 flex flex-col justify-between shadow-sm transition-all group"
          :data-testid="`empleado-item-${empleado.id}`"
        >
          <div class="space-y-4">
            <!-- Header de Tarjeta: Avatar y Datos Principales -->
            <div class="flex items-start gap-3.5">
              <div class="relative shrink-0">
                <img
                  v-if="empleado.foto_url"
                  :src="empleado.foto_url"
                  :alt="empleado.nombre"
                  class="w-12 h-12 rounded-full object-cover border-2 border-accent/40 bg-bg-marketing"
                />
                <div
                  v-else
                  class="w-12 h-12 rounded-full bg-accent/10 border border-accent/30 flex items-center justify-center text-accent font-display font-bold text-lg"
                >
                  {{ empleado.nombre.charAt(0).toUpperCase() }}
                </div>
                <span
                  class="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-surface-marketing"
                  :class="empleado.activo ? 'bg-emerald-400' : 'bg-rose-400'"
                ></span>
              </div>

              <div class="space-y-1 min-w-0 flex-1">
                <h3 class="text-base font-bold text-ink-marketing group-hover:text-accent transition-colors leading-tight truncate">
                  {{ empleado.nombre }}
                </h3>
                <p class="text-xs text-accent font-medium truncate">
                  {{ empleado.especialidad || 'Estilista Profesional' }}
                </p>
                <div class="flex items-center gap-1.5 pt-0.5">
                  <span
                    class="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider"
                    :class="empleado.activo ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'"
                    :data-testid="`badge-estado-${empleado.id}`"
                  >
                    <span>{{ empleado.activo ? 'Activo' : 'Inactivo' }}</span>
                  </span>
                </div>
              </div>
            </div>

            <!-- Detalles de Contacto y Biografía -->
            <div class="space-y-2 pt-2 border-t border-border-marketing/50 text-xs">
              <div class="flex items-center gap-2 text-muted-marketing truncate">
                <Mail class="w-3.5 h-3.5 shrink-0 text-accent/80" />
                <span class="truncate">{{ empleado.email }}</span>
              </div>
              <div class="flex items-center gap-2 text-muted-marketing">
                <Phone class="w-3.5 h-3.5 shrink-0 text-accent/80" />
                <span>{{ empleado.telefono || 'Sin teléfono registrado' }}</span>
              </div>

              <p v-if="empleado.bio" class="text-muted-marketing/80 text-[11px] line-clamp-2 pt-1 italic">
                "{{ empleado.bio }}"
              </p>
            </div>
          </div>

          <!-- Pie de Tarjeta con Acciones (T-060 / F-31, RN-08) -->
          <div class="pt-3 mt-3 border-t border-border-marketing/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-marketing">
            <span class="inline-flex items-center gap-1 font-mono text-[10px]">
              <ShieldCheck class="w-3 h-3 text-accent" />
              ROL: PELUQUERO
            </span>

            <div class="flex items-center gap-2">
              <button
                type="button"
                @click="abrirModalHorario(empleado)"
                class="inline-flex items-center gap-1 bg-surface-marketing/90 hover:bg-white/10 text-ink-marketing border border-border-marketing/80 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                :data-testid="`btn-horario-empleado-${empleado.id}`"
              >
                <Clock class="w-3.5 h-3.5 text-accent" />
                <span>Horario</span>
              </button>

              <button
                type="button"
                @click="abrirModalEdicion(empleado)"
                class="inline-flex items-center gap-1 bg-surface-marketing/90 hover:bg-white/10 text-ink-marketing border border-border-marketing/80 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                :data-testid="`btn-editar-empleado-${empleado.id}`"
              >
                <Edit2 class="w-3.5 h-3.5 text-accent" />
                <span>Editar</span>
              </button>

              <button
                type="button"
                @click="toggleEstadoEmpleado(empleado)"
                :disabled="accionandoId === empleado.id"
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50"
                :class="empleado.activo ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30'"
                :data-testid="`btn-toggle-estado-${empleado.id}`"
              >
                <Loader2 v-if="accionandoId === empleado.id" class="w-3.5 h-3.5 animate-spin" />
                <PowerOff v-else-if="empleado.activo" class="w-3.5 h-3.5" />
                <Power v-else class="w-3.5 h-3.5" />
                <span>{{ empleado.activo ? 'Desactivar' : 'Reactivar' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal de Creación de Peluquero (F-31, T-059) -->
    <div
      v-if="modalCreacionAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      data-testid="modal-nuevo-empleado"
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
            <UserPlus class="w-4 h-4 text-accent" />
            <span>Administración</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold tracking-wide">
            Nuevo Peluquero
          </h2>
          <p class="text-xs text-muted-marketing">
            Crea la cuenta del barbero con rol asignado y credenciales para su acceso al panel operativo.
          </p>
        </div>

        <!-- Formulario -->
        <form @submit.prevent="guardarNuevoEmpleado" class="space-y-4 text-xs" data-testid="form-nuevo-empleado">
          <!-- Nombre Completo -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Nombre Completo *</label>
            <input
              type="text"
              v-model="formEmpleado.nombre"
              required
              maxlength="150"
              placeholder="Ej: David Salazar Mendoza"
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-sm"
              data-testid="input-nombre-empleado"
            />
          </div>

          <!-- Email -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Correo Electrónico *</label>
            <input
              type="email"
              v-model="formEmpleado.email"
              required
              placeholder="barbero@sodix.pe"
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent"
              data-testid="input-email-empleado"
            />
          </div>

          <!-- Contraseña Temporal (Decisión T-059) -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="font-semibold text-muted-marketing block">Contraseña Temporal *</label>
              <button
                type="button"
                @click="generarPasswordSugerida"
                class="text-[10px] text-accent hover:underline font-mono cursor-pointer"
              >
                Generar sugerida
              </button>
            </div>
            <div class="relative">
              <input
                :type="mostrarPassword ? 'text' : 'password'"
                v-model="formEmpleado.password"
                required
                minlength="8"
                maxlength="100"
                placeholder="Mínimo 8 caracteres"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-3.5 pr-10 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                data-testid="input-password-empleado"
              />
              <button
                type="button"
                @click="mostrarPassword = !mostrarPassword"
                class="absolute right-3 top-2.5 text-muted-marketing hover:text-ink-marketing cursor-pointer"
              >
                <EyeOff v-if="mostrarPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
            <p class="text-[10px] text-muted-marketing">
              Comunica esta contraseña temporal al peluquero para su primer inicio de sesión.
            </p>
          </div>

          <!-- Teléfono y Especialidad -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Teléfono (Opcional)</label>
              <input
                type="tel"
                v-model="formEmpleado.telefono"
                placeholder="+51987654321"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                data-testid="input-telefono-empleado"
              />
            </div>

            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Especialidad (Opcional)</label>
              <input
                type="text"
                v-model="formEmpleado.especialidad"
                maxlength="100"
                placeholder="Ej: Fade Master & Barba Spá"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing focus:outline-none focus:border-accent"
                data-testid="input-especialidad-empleado"
              />
            </div>
          </div>

          <!-- Foto URL -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="font-semibold text-muted-marketing block">Foto (Opcional)</label>
              <button
                type="button"
                @click="modalCropperCreacionAbierto = true"
                class="inline-flex items-center gap-1.5 text-xs text-accent hover:text-accent-hover font-semibold cursor-pointer transition-colors"
                data-testid="btn-abrir-cropper-crear"
              >
                <Crop class="w-3.5 h-3.5" />
                <span>Mover / Encuadrar</span>
              </button>
            </div>
            <div class="flex items-center gap-2">
              <input
                type="text"
                v-model="formEmpleado.fotoUrl"
                placeholder="https://images.unsplash.com/... o sube una imagen"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing focus:outline-none focus:border-accent font-mono text-xs"
                data-testid="input-foto-empleado"
              />
              <button
                type="button"
                @click="modalCropperCreacionAbierto = true"
                class="shrink-0 p-2 rounded-xl bg-surface-marketing border border-border-marketing hover:border-accent text-accent cursor-pointer transition-colors"
                title="Subir o Encuadrar Foto"
              >
                <Camera class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Biografía -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Biografía Corta (Opcional)</label>
            <textarea
              v-model="formEmpleado.bio"
              rows="2"
              maxlength="500"
              placeholder="Trayectoria, técnicas favoritas o experiencia destacada..."
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl p-3 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-xs resize-none"
              data-testid="input-bio-empleado"
            ></textarea>
          </div>

          <!-- Switch Activo -->
          <div class="flex items-center justify-between p-3.5 bg-bg-marketing/60 border border-border-marketing/60 rounded-xl">
            <div class="space-y-0.5">
              <span class="font-semibold text-ink-marketing block">Habilitar en Catálogo Público</span>
              <span class="text-[11px] text-muted-marketing block">Disponible de inmediato para selección en reservas</span>
            </div>
            <label class="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                v-model="formEmpleado.activo"
                class="sr-only peer"
                data-testid="checkbox-activo-empleado"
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
              data-testid="btn-guardar-empleado"
            >
              <Loader2 v-if="guardando" class="w-4 h-4 animate-spin" />
              <CheckCircle v-else class="w-4 h-4" />
              <span>{{ guardando ? 'Guardando...' : 'Crear Peluquero' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de Edición de Peluquero (F-31, T-060) -->
    <div
      v-if="modalEdicionAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      data-testid="modal-editar-empleado"
    >
      <div
        class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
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
            Editar Peluquero
          </h2>
          <p class="text-xs text-muted-marketing">
            Modifica la información del barbero, especialidad, datos de contacto o credenciales de acceso.
          </p>
        </div>

        <!-- Formulario -->
        <form @submit.prevent="guardarEdicionEmpleado" class="space-y-4 text-xs" data-testid="form-editar-empleado">
          <!-- Nombre Completo -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Nombre Completo *</label>
            <input
              type="text"
              v-model="formEdicion.nombre"
              required
              maxlength="150"
              placeholder="Ej: David Salazar Mendoza"
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2.5 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-sm"
              data-testid="input-editar-nombre"
            />
          </div>

          <!-- Email -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Correo Electrónico *</label>
            <input
              type="email"
              v-model="formEdicion.email"
              required
              placeholder="barbero@sodix.pe"
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent"
              data-testid="input-editar-email"
            />
          </div>

          <!-- Nueva Contraseña (Opcional) -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="font-semibold text-muted-marketing block">Nueva Contraseña (Opcional)</label>
              <button
                type="button"
                @click="generarPasswordSugeridaEdicion"
                class="text-[10px] text-accent hover:underline font-mono cursor-pointer"
              >
                Generar sugerida
              </button>
            </div>
            <div class="relative">
              <input
                :type="mostrarPasswordEdicion ? 'text' : 'password'"
                v-model="formEdicion.password"
                minlength="8"
                maxlength="100"
                placeholder="Dejar en blanco para mantener la actual"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl pl-3.5 pr-10 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                data-testid="input-editar-password"
              />
              <button
                type="button"
                @click="mostrarPasswordEdicion = !mostrarPasswordEdicion"
                class="absolute right-3 top-2.5 text-muted-marketing hover:text-ink-marketing cursor-pointer"
              >
                <EyeOff v-if="mostrarPasswordEdicion" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Teléfono y Especialidad -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Teléfono (Opcional)</label>
              <input
                type="tel"
                v-model="formEdicion.telefono"
                placeholder="+51987654321"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing font-mono focus:outline-none focus:border-accent"
                data-testid="input-editar-telefono"
              />
            </div>

            <div class="space-y-1.5">
              <label class="font-semibold text-muted-marketing block">Especialidad (Opcional)</label>
              <input
                type="text"
                v-model="formEdicion.especialidad"
                maxlength="100"
                placeholder="Ej: Fade Master & Barba Spá"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing focus:outline-none focus:border-accent"
                data-testid="input-editar-especialidad"
              />
            </div>
          </div>

          <!-- Foto URL -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="font-semibold text-muted-marketing block">Foto (Opcional)</label>
              <button
                type="button"
                @click="modalCropperEdicionAbierto = true"
                class="inline-flex items-center gap-1.5 text-xs text-accent hover:text-accent-hover font-semibold cursor-pointer transition-colors"
                data-testid="btn-abrir-cropper-editar"
              >
                <Crop class="w-3.5 h-3.5" />
                <span>Mover / Encuadrar</span>
              </button>
            </div>
            <div class="flex items-center gap-2">
              <input
                type="text"
                v-model="formEdicion.fotoUrl"
                placeholder="https://images.unsplash.com/... o sube una imagen"
                class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl px-3.5 py-2 text-ink-marketing focus:outline-none focus:border-accent font-mono text-xs"
                data-testid="input-editar-foto"
              />
              <button
                type="button"
                @click="modalCropperEdicionAbierto = true"
                class="shrink-0 p-2 rounded-xl bg-surface-marketing border border-border-marketing hover:border-accent text-accent cursor-pointer transition-colors"
                title="Subir o Encuadrar Foto"
              >
                <Camera class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Biografía -->
          <div class="space-y-1.5">
            <label class="font-semibold text-muted-marketing block">Biografía Corta (Opcional)</label>
            <textarea
              v-model="formEdicion.bio"
              rows="2"
              maxlength="500"
              placeholder="Trayectoria, técnicas..."
              class="w-full bg-bg-marketing border border-border-marketing/80 rounded-xl p-3 text-ink-marketing placeholder-muted-marketing/50 focus:outline-none focus:border-accent text-xs resize-none"
              data-testid="input-editar-bio"
            ></textarea>
          </div>

          <!-- Switch Activo -->
          <div class="flex items-center justify-between p-3.5 bg-bg-marketing/60 border border-border-marketing/60 rounded-xl">
            <div class="space-y-0.5">
              <span class="font-semibold text-ink-marketing block">Habilitado en Catálogo Público</span>
              <span class="text-[11px] text-muted-marketing block">Disponible de inmediato para selección en reservas</span>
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

    <!-- Modal de Configuración de Horario Semanal (F-32, T-061) -->
    <div
      v-if="modalHorarioAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      data-testid="modal-horario-empleado"
    >
      <div
        class="bg-surface-marketing border border-border-marketing rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
      >
        <!-- Botón Cerrar -->
        <button
          type="button"
          @click="cerrarModalHorario"
          class="absolute top-5 right-5 p-2 rounded-xl text-muted-marketing hover:text-ink-marketing hover:bg-white/5 transition-colors cursor-pointer"
          data-testid="btn-cerrar-modal-horario"
        >
          <X class="w-5 h-5" />
        </button>

        <!-- Cabecera del Modal -->
        <div class="space-y-1 pr-8">
          <div class="flex items-center gap-2 text-xs font-semibold text-accent uppercase tracking-wider">
            <Clock class="w-4 h-4 text-accent" />
            <span>Horario Laboral Semanal</span>
          </div>
          <h2 class="font-display text-2xl text-ink-marketing font-bold tracking-wide">
            {{ empleadoHorarioSeleccionado?.nombre }}
          </h2>
          <p class="text-xs text-muted-marketing">
            Configura los días y turnos de trabajo recurrentes. Puedes definir múltiples franjas horarias por día (ej. mañana y tarde con receso de almuerzo).
          </p>
        </div>

        <!-- Acciones Rápidas -->
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 bg-bg-marketing/60 border border-border-marketing/60 rounded-2xl text-xs">
          <span class="text-muted-marketing font-medium">Herramientas de configuración:</span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="copiarLunesAViernes"
              class="inline-flex items-center gap-1.5 bg-surface-marketing hover:bg-accent/10 text-ink-marketing hover:text-accent border border-border-marketing hover:border-accent/40 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              data-testid="btn-copiar-lunes-viernes"
            >
              <Copy class="w-3.5 h-3.5" />
              <span>Copiar Lunes a Viernes</span>
            </button>
          </div>
        </div>

        <!-- Cargando Horarios -->
        <div v-if="cargandoHorario" class="py-12 text-center space-y-3">
          <Loader2 class="w-8 h-8 text-accent animate-spin mx-auto" />
          <p class="text-xs text-muted-marketing font-medium">Cargando horario semanal del peluquero...</p>
        </div>

        <!-- Lista de Días de la Semana -->
        <div v-else class="space-y-3" data-testid="lista-dias-horario">
          <div
            v-for="dia in diasHorario"
            :key="dia.dia"
            class="p-4 rounded-2xl border transition-all"
            :class="dia.laborable ? 'bg-surface-marketing/80 border-border-marketing' : 'bg-bg-marketing/40 border-border-marketing/40 opacity-70'"
            :data-testid="`dia-horario-${dia.dia}`"
          >
            <!-- Cabecera del Día -->
            <div class="flex items-center justify-between gap-3 pb-2.5">
              <div class="flex items-center gap-3">
                <span class="font-bold text-sm text-ink-marketing w-24">{{ dia.nombre }}</span>
                <span
                  class="text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider"
                  :class="dia.laborable ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-zinc-500/10 border-zinc-500/30 text-zinc-400'"
                >
                  {{ dia.laborable ? 'Laborable' : 'Día Libre' }}
                </span>
              </div>

              <!-- Switch Laborable -->
              <label class="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  v-model="dia.laborable"
                  @change="toggleDiaLaborable(dia)"
                  class="sr-only peer"
                  :data-testid="`switch-dia-${dia.dia}`"
                />
                <div class="w-9 h-5 bg-border-marketing/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent"></div>
              </label>
            </div>

            <!-- Bloques de Horario del Día (si es laborable) -->
            <div v-if="dia.laborable" class="space-y-2.5 pt-2 border-t border-border-marketing/40">
              <div
                v-for="(bloque, bIdx) in dia.bloques"
                :key="bIdx"
                class="flex flex-wrap items-center gap-3 bg-bg-marketing/80 p-2.5 rounded-xl border border-border-marketing/60 text-xs"
                :data-testid="`bloque-${dia.dia}-${bIdx}`"
              >
                <div class="flex items-center gap-1.5 text-muted-marketing">
                  <span class="font-semibold text-accent">Turno {{ bIdx + 1 }}:</span>
                </div>

                <div class="flex items-center gap-2">
                  <div class="space-y-0.5">
                    <span class="text-[10px] text-muted-marketing uppercase block">Inicio</span>
                    <input
                      type="time"
                      v-model="bloque.hora_inicio"
                      required
                      class="bg-surface-marketing border border-border-marketing rounded-lg px-2.5 py-1 text-ink-marketing font-mono text-xs focus:outline-none focus:border-accent"
                      :data-testid="`input-hora-inicio-${dia.dia}-${bIdx}`"
                    />
                  </div>

                  <span class="text-muted-marketing pt-3">—</span>

                  <div class="space-y-0.5">
                    <span class="text-[10px] text-muted-marketing uppercase block">Fin</span>
                    <input
                      type="time"
                      v-model="bloque.hora_fin"
                      required
                      class="bg-surface-marketing border border-border-marketing rounded-lg px-2.5 py-1 text-ink-marketing font-mono text-xs focus:outline-none focus:border-accent"
                      :data-testid="`input-hora-fin-${dia.dia}-${bIdx}`"
                    />
                  </div>
                </div>

                <button
                  v-if="dia.bloques.length > 1"
                  type="button"
                  @click="eliminarBloque(dia, bIdx)"
                  class="ml-auto text-rose-400 hover:text-rose-300 p-1.5 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                  title="Eliminar este turno"
                  :data-testid="`btn-eliminar-bloque-${dia.dia}-${bIdx}`"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>

              <!-- Botón Agregar Otro Turno en el Mismo Día -->
              <button
                type="button"
                @click="agregarBloque(dia)"
                class="inline-flex items-center gap-1.5 text-xs text-accent hover:text-accent-hover font-semibold py-1 px-2 rounded-lg hover:bg-accent/10 transition-colors cursor-pointer"
                :data-testid="`btn-agregar-bloque-${dia.dia}`"
              >
                <Plus class="w-3.5 h-3.5" />
                <span>Agregar otro turno / bloque</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Error de Validación del Horario -->
        <div v-if="errorHorario" class="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2" data-testid="error-horario">
          <AlertCircle class="w-4 h-4 shrink-0 text-rose-400" />
          <span>{{ errorHorario }}</span>
        </div>

        <!-- Pie de Acciones del Modal -->
        <div class="flex items-center justify-end gap-3 pt-3 border-t border-border-marketing/50">
          <button
            type="button"
            @click="cerrarModalHorario"
            class="bg-surface-marketing hover:bg-surface-marketing/80 text-muted-marketing hover:text-ink-marketing border border-border-marketing px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            data-testid="btn-cancelar-horario"
          >
            Cancelar
          </button>

          <button
            type="button"
            @click="guardarHorarioSemanal"
            :disabled="guardandoHorario || cargandoHorario"
            class="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-bg-marketing font-bold px-5 py-2 rounded-xl text-xs transition-all shadow-sm shadow-accent/20 hover:shadow-accent/40 disabled:opacity-50 cursor-pointer"
            data-testid="btn-guardar-horario"
          >
            <Loader2 v-if="guardandoHorario" class="w-4 h-4 animate-spin" />
            <CheckCircle v-else class="w-4 h-4" />
            <span>{{ guardandoHorario ? 'Guardando...' : 'Guardar Horario Semanal' }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Modales para Mover / Encuadrar Foto en Creación y Edición -->
    <ImageCropperModal
      v-model="modalCropperCreacionAbierto"
      :imagen-inicial="formEmpleado.fotoUrl"
      @aplicar="(dataUrl) => { formEmpleado.fotoUrl = dataUrl; }"
    />
    <ImageCropperModal
      v-model="modalCropperEdicionAbierto"
      :imagen-inicial="formEdicion.fotoUrl"
      @aplicar="(dataUrl) => { formEdicion.fotoUrl = dataUrl; }"
    />
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  Users,
  ShieldCheck,
  UserPlus,
  Mail,
  Phone,
  CheckCircle,
  CheckCircle2,
  XCircle,
  Search,
  AlertCircle,
  X,
  Loader2,
  RefreshCw,
  Eye,
  EyeOff,
  Edit2,
  Power,
  PowerOff,
  Clock,
  Plus,
  Trash2,
  Copy,
  Crop,
  Camera,
} from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import ImageCropperModal from '../components/ImageCropperModal.vue';

export interface AdminEmpleado {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  rol: 'PELUQUERO';
  activo: boolean;
  created_at?: string;
  especialidad: string | null;
  bio: string | null;
  foto_url: string | null;
}

interface BloqueHorarioUI {
  hora_inicio: string;
  hora_fin: string;
}

interface DiaHorarioUI {
  dia: number; // 1 to 6, then 0
  nombre: string;
  laborable: boolean;
  bloques: BloqueHorarioUI[];
}

const NOMBRES_DIAS: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  0: 'Domingo',
};

const empleados = ref<AdminEmpleado[]>([]);
const cargando = ref(true);
const errorCarga = ref(false);
const errorMensaje = ref('');

// Filtros y búsqueda
const busqueda = ref('');
const filtroEstado = ref<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('TODOS');

// Modal de Creación
const modalCreacionAbierto = ref(false);
const modalCropperCreacionAbierto = ref(false);
const modalCropperEdicionAbierto = ref(false);
const guardando = ref(false);
const errorFormulario = ref<string | null>(null);
const mostrarPassword = ref(false);

const formEmpleado = ref({
  nombre: '',
  email: '',
  password: '',
  telefono: '',
  especialidad: '',
  bio: '',
  fotoUrl: '',
  activo: true,
});

// Modal de Edición (T-060)
const modalEdicionAbierto = ref(false);
const guardandoEdicion = ref(false);
const errorEdicion = ref<string | null>(null);
const mostrarPasswordEdicion = ref(false);
const accionandoId = ref<string | null>(null);

const formEdicion = ref({
  id: '',
  nombre: '',
  email: '',
  password: '',
  telefono: '',
  especialidad: '',
  bio: '',
  fotoUrl: '',
  activo: true,
});

// Modal de Horario Semanal (T-061, F-32)
const modalHorarioAbierto = ref(false);
const cargandoHorario = ref(false);
const guardandoHorario = ref(false);
const errorHorario = ref<string | null>(null);
const empleadoHorarioSeleccionado = ref<AdminEmpleado | null>(null);

const crearEstructuraDiasInicial = (): DiaHorarioUI[] => {
  const ordenDias = [1, 2, 3, 4, 5, 6, 0];
  return ordenDias.map((d) => ({
    dia: d,
    nombre: NOMBRES_DIAS[d] || 'Día',
    laborable: false,
    bloques: [{ hora_inicio: '09:00', hora_fin: '18:00' }],
  }));
};

const diasHorario = ref<DiaHorarioUI[]>(crearEstructuraDiasInicial());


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
const cargarEmpleados = async () => {
  cargando.value = true;
  errorCarga.value = false;
  errorMensaje.value = '';

  try {
    const res = await fetch('/api/admin/empleados');
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'Error al obtener el personal del panel.');
    }

    empleados.value = Array.isArray(data) ? data : [];
  } catch (err: any) {
    errorCarga.value = true;
    errorMensaje.value = err?.message || 'Error de conexión con el servidor.';
  } finally {
    cargando.value = false;
  }
};

// Métricas Computadas
const totalActivos = computed(() => empleados.value.filter((e) => e.activo).length);
const totalInactivos = computed(() => empleados.value.filter((e) => !e.activo).length);

// Filtrado de Empleados
const empleadosFiltrados = computed(() => {
  let list = empleados.value;

  if (filtroEstado.value === 'ACTIVOS') {
    list = list.filter((e) => e.activo);
  } else if (filtroEstado.value === 'INACTIVOS') {
    list = list.filter((e) => !e.activo);
  }

  if (busqueda.value.trim()) {
    const term = busqueda.value.toLowerCase().trim();
    list = list.filter(
      (e) =>
        e.nombre.toLowerCase().includes(term) ||
        e.email.toLowerCase().includes(term) ||
        (e.especialidad && e.especialidad.toLowerCase().includes(term)),
    );
  }

  return list;
});

// Handlers del Modal de Creación
const generarPasswordSugerida = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
  let pass = 'Sodix2026!';
  for (let i = 0; i < 4; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  formEmpleado.value.password = pass;
  mostrarPassword.value = true;
};

const abrirModalCreacion = () => {
  formEmpleado.value = {
    nombre: '',
    email: '',
    password: '',
    telefono: '',
    especialidad: '',
    bio: '',
    fotoUrl: '',
    activo: true,
  };
  mostrarPassword.value = false;
  errorFormulario.value = null;
  modalCreacionAbierto.value = true;
};

const cerrarModalCreacion = () => {
  modalCreacionAbierto.value = false;
  errorFormulario.value = null;
};

const guardarNuevoEmpleado = async () => {
  errorFormulario.value = null;

  if (!formEmpleado.value.nombre || formEmpleado.value.nombre.trim().length < 2) {
    errorFormulario.value = 'El nombre debe tener al menos 2 caracteres.';
    return;
  }

  if (!formEmpleado.value.email || !formEmpleado.value.email.includes('@')) {
    errorFormulario.value = 'Ingrese un correo electrónico válido.';
    return;
  }

  if (!formEmpleado.value.password || formEmpleado.value.password.length < 8) {
    errorFormulario.value = 'La contraseña debe tener al menos 8 caracteres.';
    return;
  }

  guardando.value = true;

  try {
    const payload = {
      nombre: formEmpleado.value.nombre.trim(),
      email: formEmpleado.value.email.toLowerCase().trim(),
      password: formEmpleado.value.password,
      telefono: formEmpleado.value.telefono.trim() || undefined,
      especialidad: formEmpleado.value.especialidad.trim() || undefined,
      bio: formEmpleado.value.bio.trim() || undefined,
      fotoUrl: formEmpleado.value.fotoUrl.trim() || undefined,
      activo: formEmpleado.value.activo,
    };

    const res = await fetch('/api/admin/empleados', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo crear el peluquero.');
    }

    cerrarModalCreacion();
    mostrarToast(`Peluquero "${data.nombre}" creado con éxito.`, 'exito');
    await cargarEmpleados();
  } catch (err: any) {
    errorFormulario.value = err?.message || 'Ocurrió un error inesperado al registrar al peluquero.';
  } finally {
    guardando.value = false;
  }
};

// Handlers del Modal de Edición (T-060)
const generarPasswordSugeridaEdicion = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
  let pass = 'Sodix2026!';
  for (let i = 0; i < 4; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  formEdicion.value.password = pass;
  mostrarPasswordEdicion.value = true;
};

const abrirModalEdicion = (empleado: AdminEmpleado) => {
  formEdicion.value = {
    id: empleado.id,
    nombre: empleado.nombre,
    email: empleado.email,
    password: '',
    telefono: empleado.telefono || '',
    especialidad: empleado.especialidad || '',
    bio: empleado.bio || '',
    fotoUrl: empleado.foto_url || '',
    activo: empleado.activo,
  };
  mostrarPasswordEdicion.value = false;
  errorEdicion.value = null;
  modalEdicionAbierto.value = true;
};

const cerrarModalEdicion = () => {
  modalEdicionAbierto.value = false;
  errorEdicion.value = null;
};

const guardarEdicionEmpleado = async () => {
  errorEdicion.value = null;

  if (!formEdicion.value.nombre || formEdicion.value.nombre.trim().length < 2) {
    errorEdicion.value = 'El nombre debe tener al menos 2 caracteres.';
    return;
  }

  if (!formEdicion.value.email || !formEdicion.value.email.includes('@')) {
    errorEdicion.value = 'Ingrese un correo electrónico válido.';
    return;
  }

  if (formEdicion.value.password && formEdicion.value.password.length < 8) {
    errorEdicion.value = 'La nueva contraseña debe tener al menos 8 caracteres si se especifica.';
    return;
  }

  guardandoEdicion.value = true;

  try {
    const payload: any = {
      nombre: formEdicion.value.nombre.trim(),
      email: formEdicion.value.email.toLowerCase().trim(),
      telefono: formEdicion.value.telefono.trim() || null,
      especialidad: formEdicion.value.especialidad.trim() || null,
      bio: formEdicion.value.bio.trim() || null,
      fotoUrl: formEdicion.value.fotoUrl.trim() || null,
      activo: formEdicion.value.activo,
    };

    if (formEdicion.value.password && formEdicion.value.password.trim().length >= 8) {
      payload.password = formEdicion.value.password;
    }

    const res = await fetch(`/api/admin/empleados/${formEdicion.value.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo actualizar el peluquero.');
    }

    cerrarModalEdicion();
    mostrarToast(`Peluquero "${data.nombre}" actualizado con éxito.`, 'exito');
    await cargarEmpleados();
  } catch (err: any) {
    errorEdicion.value = err?.message || 'Ocurrió un error al actualizar el peluquero.';
  } finally {
    guardandoEdicion.value = false;
  }
};

const toggleEstadoEmpleado = async (empleado: AdminEmpleado) => {
  accionandoId.value = empleado.id;

  try {
    if (empleado.activo) {
      // Desactivar vía POST /api/admin/empleados/:id/desactivar
      const res = await fetch(`/api/admin/empleados/${empleado.id}/desactivar`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error?.message || 'No se pudo desactivar al peluquero.');
      }

      mostrarToast(`Peluquero "${empleado.nombre}" desactivado correctamente.`, 'exito');
    } else {
      // Reactivar vía PATCH /api/admin/empleados/:id { activo: true }
      const res = await fetch(`/api/admin/empleados/${empleado.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ activo: true }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error?.message || 'No se pudo reactivar al peluquero.');
      }

      mostrarToast(`Peluquero "${empleado.nombre}" reactivado correctamente.`, 'exito');
    }

    await cargarEmpleados();
  } catch (err: any) {
    mostrarToast(err?.message || 'Error al cambiar estado del peluquero.', 'error');
  } finally {
    accionandoId.value = null;
  }
};

// Handlers del Modal de Horario Semanal (T-061, F-32)
const abrirModalHorario = async (empleado: AdminEmpleado) => {
  empleadoHorarioSeleccionado.value = empleado;
  errorHorario.value = null;
  cargandoHorario.value = true;
  modalHorarioAbierto.value = true;
  diasHorario.value = crearEstructuraDiasInicial();

  try {
    const res = await fetch(`/api/admin/empleados/${empleado.id}/horario`);
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo obtener el horario del peluquero.');
    }

    if (Array.isArray(data) && data.length > 0) {
      // Agrupar bloques por día
      const porDia: Record<number, BloqueHorarioUI[]> = {};
      for (const b of data) {
        if (!porDia[b.dia_semana]) porDia[b.dia_semana] = [];
        const hInicio = typeof b.hora_inicio === 'string' ? b.hora_inicio.slice(0, 5) : '09:00';
        const hFin = typeof b.hora_fin === 'string' ? b.hora_fin.slice(0, 5) : '18:00';
        porDia[b.dia_semana]!.push({ hora_inicio: hInicio, hora_fin: hFin });
      }

      diasHorario.value.forEach((d) => {
        const bloquesDia = porDia[d.dia];
        if (bloquesDia && bloquesDia.length > 0) {
          d.laborable = true;
          d.bloques = [...bloquesDia];
        } else {
          d.laborable = false;
          d.bloques = [{ hora_inicio: '09:00', hora_fin: '18:00' }];
        }
      });
    }
  } catch (err: any) {
    errorHorario.value = err?.message || 'Error al cargar horarios del peluquero.';
  } finally {
    cargandoHorario.value = false;
  }
};

const cerrarModalHorario = () => {
  modalHorarioAbierto.value = false;
  empleadoHorarioSeleccionado.value = null;
  errorHorario.value = null;
};

const toggleDiaLaborable = (dia: DiaHorarioUI) => {
  if (dia.laborable && dia.bloques.length === 0) {
    dia.bloques.push({ hora_inicio: '09:00', hora_fin: '18:00' });
  }
};

const agregarBloque = (dia: DiaHorarioUI) => {
  const ultimoBloque = dia.bloques[dia.bloques.length - 1];
  let inicio = '15:00';
  let fin = '20:00';
  if (ultimoBloque) {
    inicio = ultimoBloque.hora_fin > '14:00' ? ultimoBloque.hora_fin : '15:00';
    fin = '20:00';
  }
  dia.bloques.push({ hora_inicio: inicio, hora_fin: fin });
};

const eliminarBloque = (dia: DiaHorarioUI, index: number) => {
  dia.bloques.splice(index, 1);
};

const copiarLunesAViernes = () => {
  const lunes = diasHorario.value.find((d) => d.dia === 1);
  if (!lunes) return;

  diasHorario.value.forEach((d) => {
    if ([2, 3, 4, 5].includes(d.dia)) {
      d.laborable = lunes.laborable;
      d.bloques = lunes.bloques.map((b) => ({ ...b }));
    }
  });
  mostrarToast('Horario de Lunes copiado a Martes, Miércoles, Jueves y Viernes.', 'exito');
};

const guardarHorarioSemanal = async () => {
  if (!empleadoHorarioSeleccionado.value) return;
  errorHorario.value = null;

  const bloquesPayload: Array<{ dia_semana: number; hora_inicio: string; hora_fin: string }> = [];

  for (const dia of diasHorario.value) {
    if (dia.laborable) {
      if (dia.bloques.length === 0) {
        errorHorario.value = `El día ${dia.nombre} está marcado como laborable pero no tiene turnos definidos.`;
        return;
      }

      for (let i = 0; i < dia.bloques.length; i++) {
        const b = dia.bloques[i];
        if (!b) continue;
        if (!b.hora_inicio || !b.hora_fin) {
          errorHorario.value = `Complete las horas de inicio y fin para el día ${dia.nombre}.`;
          return;
        }
        if (b.hora_fin <= b.hora_inicio) {
          errorHorario.value = `En ${dia.nombre} (Turno ${i + 1}), la hora de fin (${b.hora_fin}) debe ser mayor a la hora de inicio (${b.hora_inicio}).`;
          return;
        }
      }

      const ordenados = [...dia.bloques].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
      for (let i = 0; i < ordenados.length - 1; i++) {
        const actual = ordenados[i];
        const siguiente = ordenados[i + 1];
        if (actual && siguiente && actual.hora_fin > siguiente.hora_inicio) {
          errorHorario.value = `En ${dia.nombre} existen turnos que se superponen entre sí.`;
          return;
        }
      }

      for (const b of dia.bloques) {
        bloquesPayload.push({
          dia_semana: dia.dia,
          hora_inicio: b.hora_inicio,
          hora_fin: b.hora_fin,
        });
      }
    }
  }

  guardandoHorario.value = true;

  try {
    const res = await fetch(`/api/admin/empleados/${empleadoHorarioSeleccionado.value.id}/horario`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ bloques: bloquesPayload }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error?.message || 'No se pudo guardar el horario semanal.');
    }

    cerrarModalHorario();
    mostrarToast(`Horario semanal de "${empleadoHorarioSeleccionado.value?.nombre || 'peluquero'}" actualizado con éxito.`, 'exito');
  } catch (err: any) {
    errorHorario.value = err?.message || 'Error al guardar horario semanal.';
  } finally {
    guardandoHorario.value = false;
  }
};

onMounted(() => {
  cargarEmpleados();
});
</script>
