import { defineStore } from 'pinia';
import type { Servicio } from '@barberia-sodix/shared';

export interface WizardPeluquero {
  id: string | null; // null = "Cualquiera disponible"
  nombre: string;
  especialidad?: string;
  fotoUrl?: string;
}

export interface WizardBloqueHorario {
  fecha: string; // YYYY-MM-DD
  horaInicio: string; // HH:mm
  horaFin: string; // HH:mm
}

export interface ReservaCreada {
  id: string;
  clienteId: string;
  peluqueroId: string;
  servicioId: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  precioSnapshot: string;
  duracionSnapshotMinutos: number;
  estado: string;
  expiraEn: string;
  createdAt: string;
  updatedAt: string;
}

export interface PagoCompletado {
  id: string;
  reservaId: string;
  estado: 'APROBADO';
  montoAbono: number;
  saldoPendiente: number;
  medioPago: string;
  culqiChargeId: string | null;
}

export interface ReservaWizardState {
  pasoActual: number;
  servicioId: string | null;
  servicioSeleccionado: Servicio | null;
  peluqueroId: string | null; // null = cualquiera disponible
  peluqueroSeleccionado: WizardPeluquero | null;
  fechaHoraInicio: string | null;
  bloqueSeleccionado: WizardBloqueHorario | null;
  reservaCreada: ReservaCreada | null;
  pagoCompletado: PagoCompletado | null;
}

export const CUALQUIERA_DISPONIBLE: WizardPeluquero = {
  id: null,
  nombre: 'Cualquiera disponible',
  especialidad: 'Asignación automática según disponibilidad',
};

export const useReservaWizardStore = defineStore('reservaWizard', {
  state: (): ReservaWizardState => ({
    pasoActual: 1,
    servicioId: null,
    servicioSeleccionado: null,
    peluqueroId: null,
    peluqueroSeleccionado: null,
    fechaHoraInicio: null,
    bloqueSeleccionado: null,
    reservaCreada: null,
    pagoCompletado: null,
  }),

  getters: {
    puedeAvanzarPaso1: (state) => !!state.servicioId,
    puedeAvanzarPaso2: (state) => !!state.servicioId && state.peluqueroSeleccionado !== null,
    puedeAvanzarPaso3: (state) => !!state.servicioId && state.peluqueroSeleccionado !== null && !!state.fechaHoraInicio,
    esPeluqueroCualquiera: (state) => state.peluqueroId === null && state.peluqueroSeleccionado !== null,
  },

  actions: {
    seleccionarServicio(servicio: Servicio) {
      this.servicioId = servicio.id;
      this.servicioSeleccionado = servicio;
      // Limpiar horario al cambiar servicio (duración puede cambiar)
      this.fechaHoraInicio = null;
      this.bloqueSeleccionado = null;
    },

    seleccionarPeluquero(peluquero: WizardPeluquero | null) {
      if (!peluquero || peluquero.id === null) {
        this.peluqueroId = null;
        this.peluqueroSeleccionado = { ...CUALQUIERA_DISPONIBLE };
      } else {
        this.peluqueroId = peluquero.id;
        this.peluqueroSeleccionado = peluquero;
      }
      // Limpiar horario al cambiar peluquero
      this.fechaHoraInicio = null;
      this.bloqueSeleccionado = null;
    },

    seleccionarFechaHora(fechaHora: string, bloque?: WizardBloqueHorario) {
      this.fechaHoraInicio = fechaHora;
      if (bloque) {
        this.bloqueSeleccionado = bloque;
      }
    },

    setReservaCreada(reserva: ReservaCreada) {
      this.reservaCreada = reserva;
    },

    setPagoCompletado(pago: PagoCompletado) {
      this.pagoCompletado = pago;
      this.pasoActual = 5;
    },

    setPaso(paso: number) {
      if (paso < 1 || paso > 5) return;
      // Validar que los pasos previos estén completos antes de saltar
      if (paso === 2 && !this.puedeAvanzarPaso1) return;
      if (paso === 3 && !this.puedeAvanzarPaso2) return;
      if (paso === 4 && !this.puedeAvanzarPaso3) return;
      if (paso === 5 && !this.pagoCompletado) return;

      this.pasoActual = paso;
    },

    avanzarPaso() {
      if (this.pasoActual === 1 && this.puedeAvanzarPaso1) {
        this.pasoActual = 2;
      } else if (this.pasoActual === 2 && this.puedeAvanzarPaso2) {
        this.pasoActual = 3;
      } else if (this.pasoActual === 3 && this.puedeAvanzarPaso3) {
        this.pasoActual = 4;
      }
    },

    retrocederPaso() {
      if (this.pasoActual > 1 && this.pasoActual < 5) {
        this.pasoActual -= 1;
      }
    },

    reiniciar() {
      this.pasoActual = 1;
      this.servicioId = null;
      this.servicioSeleccionado = null;
      this.peluqueroId = null;
      this.peluqueroSeleccionado = null;
      this.fechaHoraInicio = null;
      this.bloqueSeleccionado = null;
      this.reservaCreada = null;
      this.pagoCompletado = null;
    },
  },
});
