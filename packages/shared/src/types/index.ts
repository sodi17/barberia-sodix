/**
 * Shared TypeScript types for Barbería Sodix
 * Used by both frontend (Vue) and backend (NestJS)
 */

// ============================================
// User & Auth Types
// ============================================

export type UserRole = 'CLIENTE' | 'PELUQUERO' | 'ADMINISTRADOR' | 'SUPER_ADMIN';

export interface User {
  id: string;
  email: string;
  nombre: string;
  telefono?: string;
  rol: UserRole;
  activo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  rol: UserRole;
  barberiaId?: string;
  barberiaSlug?: string;
  iat?: number;
  exp?: number;
}

// ============================================
// Service Types
// ============================================

export interface Servicio {
  id: string;
  nombre: string;
  descripcion?: string;
  duracionMinutos: number;
  precio: number; // decimal (PEN, ej. 35.00)
  activo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServicioCreateDTO {
  nombre: string;
  descripcion?: string;
  duracionMinutos: number;
  precio: number;
}

export interface ServicioUpdateDTO {
  nombre?: string;
  descripcion?: string;
  duracionMinutos?: number;
  precio?: number;
  activo?: boolean;
}

// ============================================
// Barber/Employee Types
// ============================================

export interface PerfilPeluquero {
  id: string;
  userId: string;
  fotoUrl?: string;
  especialidad?: string;
  bio?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PerfilPeluqueroCreateDTO {
  fotoUrl?: string;
  especialidad?: string;
  bio?: string;
}

export interface PerfilPeluqueroUpdateDTO {
  fotoUrl?: string;
  especialidad?: string;
  bio?: string;
}

export interface HorarioLaboral {
  id: string;
  peluqueroId: string;
  diaSemana: number; // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
  horaInicio: string; // HH:mm
  horaFin: string; // HH:mm
  createdAt: Date;
  updatedAt: Date;
}

export interface HorarioLaboralCreateDTO {
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
}

export interface HorarioLaboralUpdateDTO {
  diaSemana?: number;
  horaInicio?: string;
  horaFin?: string;
}

export interface ExcepcionHorario {
  id: string;
  peluqueroId: string;
  fecha: Date; // solo fecha
  horaInicio?: string; // HH:mm - si null, día completo bloqueado
  horaFin?: string; // HH:mm
  motivo?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExcepcionHorarioCreateDTO {
  fecha: Date;
  horaInicio?: string;
  horaFin?: string;
  motivo?: string;
}

export interface ExcepcionHorarioUpdateDTO {
  fecha?: Date;
  horaInicio?: string;
  horaFin?: string;
  motivo?: string;
}

// ============================================
// Reservation Types
// ============================================

export type ReservationStatus =
  'PENDIENTE_PAGO' | 'CONFIRMADA' | 'COMPLETADA' | 'CANCELADA' | 'NO_SHOW';

export interface Reserva {
  id: string;
  clienteId: string;
  peluqueroId: string;
  servicioId: string;
  fechaHoraInicio: Date;
  fechaHoraFin: Date;
  estado: ReservationStatus;
  precioSnapshot: number; // decimal (PEN)
  duracionSnapshot: number; // en minutos
  abonoSnapshot: number; // decimal (PEN)
  createdAt: Date;
  updatedAt: Date;
}

export interface ReservaCreateDTO {
  servicioId: string;
  peluqueroId?: string; // opcional = "cualquiera disponible"
  fechaHoraInicio: Date;
}

export interface ReservaWithRelations extends Reserva {
  cliente: Pick<User, 'id' | 'nombre' | 'email' | 'telefono'>;
  peluquero: Pick<User, 'id' | 'nombre'> & { perfil?: PerfilPeluquero };
  servicio: Pick<Servicio, 'id' | 'nombre' | 'duracionMinutos' | 'precio'>;
  pago?: Pago;
}

// ============================================
// Payment Types
// ============================================

export type PagoStatus = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'REEMBOLSADO';

export type ProveedorPago = 'CULQI' | 'MERCADOPAGO';

export interface Pago {
  id: string;
  reservaId: string;
  monto: number; // decimal (PEN)
  estado: PagoStatus;
  proveedor: ProveedorPago;
  proveedorTransaccionId?: string;
  proveedorData?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface PagoCreateDTO {
  reservaId: string;
  culqiToken?: string; // Token generado por Culqi Checkout
  token?: string; // Token genérico de pasarela
  medioPago: 'TARJETA' | 'YAPE';
}

// ============================================
// Configuration Types
// ============================================

export interface Configuracion {
  id: string;
  clave: string;
  valor: string;
  descripcion?: string;
  updatedAt: Date;
}

export type ConfigKey =
  | 'porcentaje_abono'
  | 'anticipacion_minima_horas'
  | 'horizonte_maximo_dias'
  | 'limite_cancelacion_horas'
  | 'permitir_pago_en_local_reserva_manual'
  | 'ventana_reserva_temporal_minutos';

export interface ConfigUpdateDTO {
  valor: string;
}

// ============================================
// Availability Types
// ============================================

export interface BloqueDisponible {
  inicio: Date;
  fin: Date;
  peluqueroId: string;
  peluqueroNombre: string;
}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
