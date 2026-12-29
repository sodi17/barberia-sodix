import { z } from 'zod';

// ============================================
// Shared Primitive Schemas
// ============================================

export const emailSchema = z
  .string()
  .email('Email inválido')
  .toLowerCase();

export const phoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{1,14}$/, 'Teléfono inválido')
  .optional()
  .nullable();

// ============================================
// Auth & User Schemas
// ============================================

export const rolUsuarioSchema = z.enum(['CLIENTE', 'PELUQUERO', 'ADMINISTRADOR', 'SUPER_ADMIN']);

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'La contraseña es requerida'),
  })
  .strict();

export const registerSchema = z
  .object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(150),
    email: emailSchema,
    telefono: phoneSchema,
    password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(150).optional(),
    email: emailSchema.optional(),
    telefono: phoneSchema.optional(),
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(8, 'La nueva contraseña debe tener al menos 8 caracteres')
      .or(z.literal(''))
      .optional(),
  })
  .strict()
  .refine(
    (data) => {
      if (
        data.newPassword &&
        data.newPassword.trim().length > 0 &&
        (!data.currentPassword || data.currentPassword.trim().length === 0)
      ) {
        return false;
      }
      return true;
    },
    {
      message: 'Debe ingresar la contraseña actual para establecer una nueva contraseña.',
      path: ['currentPassword'],
    },
  )
  .refine(
    (data) =>
      !(
        data.newPassword &&
        data.newPassword.trim().length > 0 &&
        data.currentPassword === data.newPassword
      ),
    {
      message: 'La nueva contraseña debe ser diferente a la actual.',
      path: ['newPassword'],
    },
  );

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const guestAuthSchema = z
  .object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(150),
    telefono: z
      .string()
      .regex(/^\+?[1-9]\d{6,14}$/, 'Ingresa un número de celular válido'),
    email: emailSchema.optional().or(z.literal('')),
  })
  .strict();

export type GuestAuthInput = z.infer<typeof guestAuthSchema>;

// ============================================
// Horarios & Disponibilidad Schemas (F-10)
// ============================================

export const consultarDisponibilidadQuerySchema = z
  .object({
    servicioId: z.string().uuid('El ID de servicio debe ser un UUID válido'),
    fecha: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD'),
    peluqueroId: z
      .string()
      .uuid('El ID de peluquero debe ser un UUID válido')
      .optional(),
  })
  .strict();

export type ConsultarDisponibilidadQuery = z.infer<typeof consultarDisponibilidadQuerySchema>;

// ============================================
// Reservas Schemas (F-10, CU-01)
// ============================================

export const crearReservaSchema = z
  .object({
    servicioId: z.string().uuid('El ID de servicio debe ser un UUID válido'),
    fechaHoraInicio: z
      .string()
      .datetime('La fecha y hora de inicio debe ser un string ISO 8601 válido')
      .or(z.date()),
    peluqueroId: z
      .string()
      .uuid('El ID de peluquero debe ser un UUID válido')
      .optional(),
  })
  .strict();

export type CrearReservaDto = z.infer<typeof crearReservaSchema>;

export const reprogramarReservaSchema = z
  .object({
    fechaHoraInicio: z
      .string()
      .datetime('La fecha y hora de inicio debe ser un string ISO 8601 válido')
      .or(z.date()),
    servicioId: z
      .string()
      .uuid('El ID de servicio debe ser un UUID válido')
      .optional(),
    peluqueroId: z
      .string()
      .uuid('El ID de peluquero debe ser un UUID válido')
      .optional()
      .nullable(),
  })
  .strict();

export type ReprogramarReservaDto = z.infer<typeof reprogramarReservaSchema>;

// ============================================
// Pagos Schemas (T-045, RN-12, RN-13, RN-16)
// ============================================

export const medioPagoSchema = z.enum(['TARJETA', 'YAPE']);

export const crearPagoSchema = z
  .object({
    reservaId: z.string().uuid('El ID de reserva debe ser un UUID válido'),
    culqiToken: z.string().min(1, 'El token de Culqi es requerido'),
    medioPago: medioPagoSchema,
  })
  .strict();

export type CrearPagoDto = z.infer<typeof crearPagoSchema>;

// ============================================
// Panel Peluquero: Bloqueos de Horario (F-23, T-055)
// ============================================

export const crearBloqueoSchema = z
  .object({
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe estar en formato YYYY-MM-DD'),
    fechaFin: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de fin debe estar en formato YYYY-MM-DD')
      .optional()
      .nullable(),
    horaInicio: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'La hora de inicio debe estar en formato HH:mm')
      .optional()
      .nullable(),
    horaFin: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'La hora de fin debe estar en formato HH:mm')
      .optional()
      .nullable(),
    motivo: z.string().max(255, 'El motivo no puede exceder 255 caracteres').optional().nullable(),
    peluqueroId: z.string().optional().nullable(),
    peluquero_id: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.fechaFin && data.fechaFin.trim()) {
        return data.fechaFin.trim() >= data.fecha.trim();
      }
      return true;
    },
    {
      message: 'La fecha de fin no puede ser anterior a la fecha de inicio.',
      path: ['fechaFin'],
    },
  )
  .refine(
    (data) => {
      const tieneInicio = Boolean(data.horaInicio && data.horaInicio.trim());
      const tieneFin = Boolean(data.horaFin && data.horaFin.trim());
      if (tieneInicio !== tieneFin) {
        return false;
      }
      if (tieneInicio && tieneFin && data.horaInicio && data.horaFin) {
        return data.horaFin > data.horaInicio;
      }
      return true;
    },
    {
      message: 'Si se especifica rango de horas, deben enviarse ambas y la hora de fin debe ser posterior a la de inicio.',
      path: ['horaFin'],
    },
  )
  .refine(
    (data) => {
      const esRangoDias = Boolean(data.fechaFin && data.fechaFin.trim() > data.fecha.trim());
      const tieneHoras = Boolean(data.horaInicio || data.horaFin);
      if (esRangoDias && tieneHoras) {
        return false;
      }
      return true;
    },
    {
      message: 'Los bloqueos de múltiples días se aplican como cierre de día completo.',
      path: ['horaInicio'],
    },
  );

export type CrearBloqueoInput = z.infer<typeof crearBloqueoSchema>;

/**
 * Schema para actualización del perfil profesional del peluquero (T-056, F-24).
 * Permite modificar especialidad, bio y fotoUrl.
 */
export const actualizarPerfilPeluqueroSchema = z.object({
  especialidad: z
    .string()
    .max(150, 'La especialidad no puede exceder 150 caracteres.')
    .optional()
    .nullable(),
  bio: z
    .string()
    .max(1000, 'La biografía no puede exceder 1000 caracteres.')
    .optional()
    .nullable(),
  fotoUrl: z
    .string()
    .url('La URL de la foto debe ser válida.')
    .or(z.string().startsWith('data:image/'))
    .optional()
    .nullable()
    .or(z.literal('')),
});

export type ActualizarPerfilPeluqueroInput = z.infer<typeof actualizarPerfilPeluqueroSchema>;

// ============================================
// Panel Peluquero: Consulta de Agenda (F-20, T-053)
// ============================================

export const vistaAgendaSchema = z.enum(['dia', 'semana', 'mes', 'rango']);
export type VistaAgenda = z.infer<typeof vistaAgendaSchema>;

export const consultaAgendaSchema = z.object({
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe estar en formato YYYY-MM-DD')
    .optional(),
  fechaInicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de inicio debe estar en formato YYYY-MM-DD')
    .optional(),
  fechaFin: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de fin debe estar en formato YYYY-MM-DD')
    .optional(),
  vista: vistaAgendaSchema.optional(),
});

export type ConsultaAgendaQuery = z.infer<typeof consultaAgendaSchema>;

// ============================================
// Admin: Catálogo de Servicios (F-30, T-057)
// ============================================

export const crearServicioSchema = z
  .object({
    nombre: z
      .string({ required_error: 'El nombre es requerido' })
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(100, 'El nombre no puede exceder 100 caracteres'),
    descripcion: z
      .string()
      .trim()
      .max(500, 'La descripción no puede exceder 500 caracteres')
      .optional()
      .nullable(),
    duracionMinutos: z
      .number({ required_error: 'La duración en minutos es requerida', invalid_type_error: 'La duración debe ser un número entero' })
      .int('La duración debe ser un número entero')
      .min(5, 'La duración mínima es de 5 minutos')
      .max(480, 'La duración máxima es de 480 minutos (8 horas)'),
    precio: z
      .number({ required_error: 'El precio es requerido', invalid_type_error: 'El precio debe ser un número válido' })
      .positive('El precio debe ser mayor a 0')
      .max(9999.99, 'El precio no puede exceder 9999.99')
      .or(
        z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/, 'El precio debe ser un monto válido (ej: 45.00)')
          .refine((val) => Number(val) > 0, 'El precio debe ser mayor a 0')
      ),
    activo: z.boolean().optional(),
  })
  .strict();

export type CrearServicioInput = z.infer<typeof crearServicioSchema>;

export const actualizarServicioSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(100, 'El nombre no puede exceder 100 caracteres')
      .optional(),
    descripcion: z
      .string()
      .trim()
      .max(500, 'La descripción no puede exceder 500 caracteres')
      .optional()
      .nullable(),
    duracionMinutos: z
      .number({ invalid_type_error: 'La duración debe ser un número entero' })
      .int('La duración debe ser un número entero')
      .min(5, 'La duración mínima es de 5 minutos')
      .max(480, 'La duración máxima es de 480 minutos (8 horas)')
      .optional(),
    precio: z
      .number({ invalid_type_error: 'El precio debe ser un número válido' })
      .positive('El precio debe ser mayor a 0')
      .max(9999.99, 'El precio no puede exceder 9999.99')
      .or(
        z
          .string()
          .regex(/^\d+(\.\d{1,2})?$/, 'El precio debe ser un monto válido (ej: 45.00)')
          .refine((val) => Number(val) > 0, 'El precio debe ser mayor a 0')
      )
      .optional(),
    activo: z.boolean().optional(),
  })
  .strict();

export type ActualizarServicioInput = z.infer<typeof actualizarServicioSchema>;

// ============================================
// Admin: Empleados / Peluqueros Schemas (F-31, T-059)
// ============================================

export const crearPeluqueroSchema = z
  .object({
    nombre: z
      .string({ required_error: 'El nombre es requerido' })
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(150, 'El nombre no puede exceder 150 caracteres'),
    email: emailSchema,
    password: z
      .string({ required_error: 'La contraseña temporal es requerida' })
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .max(100, 'La contraseña no puede exceder 100 caracteres'),
    telefono: phoneSchema.optional(),
    especialidad: z
      .string()
      .trim()
      .max(100, 'La especialidad no puede exceder 100 caracteres')
      .optional()
      .nullable(),
    bio: z
      .string()
      .trim()
      .max(500, 'La biografía no puede exceder 500 caracteres')
      .optional()
      .nullable(),
    fotoUrl: z
      .string()
      .trim()
      .url('URL de foto inválida')
      .or(z.string().startsWith('data:image/'))
      .or(z.literal(''))
      .optional()
      .nullable(),
    activo: z.boolean().optional(),
  })
  .strict();

export type CrearPeluqueroInput = z.infer<typeof crearPeluqueroSchema>;

export const actualizarPeluqueroSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(150, 'El nombre no puede exceder 150 caracteres')
      .optional(),
    email: emailSchema.optional(),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .max(100, 'La contraseña no puede exceder 100 caracteres')
      .or(z.literal(''))
      .optional()
      .nullable(),
    telefono: phoneSchema.optional(),
    especialidad: z
      .string()
      .trim()
      .max(100, 'La especialidad no puede exceder 100 caracteres')
      .optional()
      .nullable(),
    bio: z
      .string()
      .trim()
      .max(500, 'La biografía no puede exceder 500 caracteres')
      .optional()
      .nullable(),
    fotoUrl: z
      .string()
      .trim()
      .url('URL de foto inválida')
      .or(z.string().startsWith('data:image/'))
      .or(z.literal(''))
      .optional()
      .nullable(),
    activo: z.boolean().optional(),
  })
  .strict();

export type ActualizarPeluqueroInput = z.infer<typeof actualizarPeluqueroSchema>;

// ============================================
// Horarios Laborales de Peluqueros (F-32, T-061)
// ============================================

export const bloqueHorarioLaboralSchema = z
  .object({
    dia_semana: z
      .number({ required_error: 'El día de la semana es requerido' })
      .int('El día de la semana debe ser un entero')
      .min(0, 'El día de la semana debe ser entre 0 y 6')
      .max(6, 'El día de la semana debe ser entre 0 y 6'),
    hora_inicio: z
      .string({ required_error: 'La hora de inicio es requerida' })
      .regex(
        /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/,
        'Formato de hora de inicio inválido (HH:MM o HH:MM:SS)',
      ),
    hora_fin: z
      .string({ required_error: 'La hora de fin es requerida' })
      .regex(
        /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/,
        'Formato de hora de fin inválido (HH:MM o HH:MM:SS)',
      ),
  })
  .strict()
  .refine((data) => data.hora_fin > data.hora_inicio, {
    message: 'La hora de fin debe ser posterior a la hora de inicio',
    path: ['hora_fin'],
  });

export type BloqueHorarioLaboralInput = z.infer<typeof bloqueHorarioLaboralSchema>;

export const actualizarHorarioPeluqueroSchema = z
  .object({
    bloques: z.array(bloqueHorarioLaboralSchema, {
      required_error: 'La lista de bloques de horario es requerida',
    }),
  })
  .strict()
  .refine(
    (data) => {
      // Validar que no existan bloques solapados en el mismo día
      const porDia: Record<number, BloqueHorarioLaboralInput[]> = {};
      for (const bloque of data.bloques) {
        if (!porDia[bloque.dia_semana]) {
          porDia[bloque.dia_semana] = [];
        }
        porDia[bloque.dia_semana].push(bloque);
      }

      for (const dia in porDia) {
        const bloquesDia = [...porDia[dia]].sort((a, b) =>
          a.hora_inicio.localeCompare(b.hora_inicio),
        );
        for (let i = 0; i < bloquesDia.length - 1; i++) {
          if (bloquesDia[i].hora_fin > bloquesDia[i + 1].hora_inicio) {
            return false; // Se solapan
          }
        }
      }
      return true;
    },
    {
      message: 'No puede haber bloques de horario superpuestos en el mismo día de la semana',
      path: ['bloques'],
    },
  );

export type ActualizarHorarioPeluqueroInput = z.infer<
  typeof actualizarHorarioPeluqueroSchema
>;

// ============================================
// Excepciones de Horario y Feriados (F-33, T-062)
// ============================================

export const tipoExcepcionSchema = z.enum(['CIERRE', 'HORARIO_ESPECIAL']);
export type TipoExcepcion = z.infer<typeof tipoExcepcionSchema>;

export const crearExcepcionAdminSchema = z
  .object({
    peluqueroId: z
      .string()
      .uuid('El ID de peluquero debe ser un UUID válido')
      .optional()
      .nullable(),
    fecha: z
      .string({ required_error: 'La fecha es requerida' })
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)'),
    fechaFin: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha de fin inválido (YYYY-MM-DD)')
      .optional()
      .nullable(),
    tipo: tipoExcepcionSchema.default('CIERRE'),
    horaInicio: z
      .string()
      .regex(
        /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/,
        'Formato de hora de inicio inválido (HH:MM o HH:MM:SS)',
      )
      .optional()
      .nullable(),
    horaFin: z
      .string()
      .regex(
        /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/,
        'Formato de hora de fin inválido (HH:MM o HH:MM:SS)',
      )
      .optional()
      .nullable(),
    motivo: z
      .string()
      .trim()
      .max(255, 'El motivo no puede exceder 255 caracteres')
      .optional()
      .nullable(),
  })
  .strict()
  .refine(
    (data) => {
      if (data.fechaFin && data.fechaFin < data.fecha) {
        return false;
      }
      return true;
    },
    {
      message: 'La fecha de fin debe ser igual o posterior a la fecha de inicio',
      path: ['fechaFin'],
    },
  )
  .refine(
    (data) => {
      if (data.tipo === 'HORARIO_ESPECIAL') {
        if (!data.horaInicio || !data.horaFin) {
          return false;
        }
        return data.horaFin > data.horaInicio;
      }
      return true;
    },
    {
      message:
        'Para un horario especial se requiere hora de inicio y hora de fin válidas (hora fin mayor a inicio)',
      path: ['horaFin'],
    },
  );

export type CrearExcepcionAdminInput = z.infer<typeof crearExcepcionAdminSchema>;

// ============================================
// Admin: Calendario General de Citas (F-36, T-063)
// ============================================

export const vistaCalendarioAdminSchema = z.enum(['dia', 'semana', 'mes', 'rango']);
export type VistaCalendarioAdmin = z.infer<typeof vistaCalendarioAdminSchema>;

export const consultaCalendarioAdminSchema = z.object({
  desde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha "desde" debe estar en formato YYYY-MM-DD')
    .optional(),
  hasta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha "hasta" debe estar en formato YYYY-MM-DD')
    .optional(),
  fechaInicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de inicio debe estar en formato YYYY-MM-DD')
    .optional(),
  fechaFin: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de fin debe estar en formato YYYY-MM-DD')
    .optional(),
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de referencia debe estar en formato YYYY-MM-DD')
    .optional(),
  vista: vistaCalendarioAdminSchema.optional(),
  peluqueroId: z.string().uuid('ID de peluquero inválido').optional().nullable(),
});

export type ConsultaCalendarioAdminQuery = z.infer<typeof consultaCalendarioAdminSchema>;

export interface PeluqueroCalendarioAdminDto {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  especialidad: string | null;
  fotoUrl: string | null;
  activo: boolean;
}

export interface ReservaCalendarioAdminDto {
  id: string;
  clienteId: string;
  clienteNombre: string;
  clienteEmail: string;
  clienteTelefono: string | null;
  peluqueroId: string;
  peluqueroNombre: string;
  servicioId: string;
  servicioNombre: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  fechaStr?: string;
  horaInicioStr?: string;
  horaFinStr?: string;
  precioSnapshot: number;
  duracionSnapshotMinutos: number;
  estado: 'PENDIENTE_PAGO' | 'CONFIRMADA' | 'COMPLETADA' | 'CANCELADA' | 'NO_SHOW';
  pago?: {
    id: string;
    montoAbono: number;
    saldoPendiente: number;
    medioPago: string;
    estado: string;
  } | null;
}

export interface ExcepcionCalendarioAdminDto {
  id: string;
  peluqueroId: string | null;
  fecha: string;
  tipo: 'CIERRE' | 'HORARIO_ESPECIAL';
  horaInicio: string | null;
  horaFin: string | null;
  motivo: string | null;
}

export interface HorarioLaboralCalendarioAdminDto {
  peluqueroId: string;
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
}

export interface ResumenCalendarioAdminDto {
  totalReservas: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
  noShow: number;
  ingresosTotales: number;
}

export interface AdminCalendarioResponse {
  fechaInicio: string;
  fechaFin: string;
  fechaRef: string;
  vista: VistaCalendarioAdmin;
  peluqueros: PeluqueroCalendarioAdminDto[];
  reservas: ReservaCalendarioAdminDto[];
  excepciones: ExcepcionCalendarioAdminDto[];
  horariosLaborales: HorarioLaboralCalendarioAdminDto[];
  resumen: ResumenCalendarioAdminDto;
}

// ============================================
// Admin: Listado y Búsqueda de Reservas (F-34, T-065)
// ============================================

export const consultaReservasAdminSchema = z.object({
  busqueda: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  estado: z
    .enum(['PENDIENTE_PAGO', 'CONFIRMADA', 'COMPLETADA', 'CANCELADA', 'NO_SHOW', 'TODOS'])
    .optional(),
  peluqueroId: z.string().uuid('ID de peluquero inválido').optional().nullable(),
  desde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha "desde" debe estar en formato YYYY-MM-DD')
    .optional(),
  hasta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha "hasta" debe estar en formato YYYY-MM-DD')
    .optional(),
  fechaInicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de inicio debe estar en formato YYYY-MM-DD')
    .optional(),
  fechaFin: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de fin debe estar en formato YYYY-MM-DD')
    .optional(),
  orden: z.enum(['ASC', 'DESC']).default('DESC').optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  pagina: z.coerce.number().int().min(1).default(1).optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export type ConsultaReservasAdminQuery = z.infer<typeof consultaReservasAdminSchema>;

export interface ItemReservaAdminDto {
  id: string;
  codigo: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  fechaStr: string;
  horaInicioStr: string;
  horaFinStr: string;
  clienteId: string;
  clienteNombre: string;
  clienteEmail: string;
  clienteTelefono: string | null;
  peluqueroId: string;
  peluqueroNombre: string;
  peluqueroEmail: string;
  servicioId: string;
  servicioNombre: string;
  duracionMinutos: number;
  precioSnapshot: number;
  estado: 'PENDIENTE_PAGO' | 'CONFIRMADA' | 'COMPLETADA' | 'CANCELADA' | 'NO_SHOW';
  pago?: {
    id: string;
    montoAbono: number;
    saldoPendiente: number;
    medioPago: string;
    estado: string;
    montoRetenido?: number;
    montoReembolsado?: number;
  } | null;
  createdAt: string;
}

export interface ResumenReservasAdminDto {
  total: number;
  pendientes: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
  noShow: number;
  montoTotal: number;
}

export interface AdminReservasResponse {
  reservas: ItemReservaAdminDto[];
  total: number;
  pagina: number;
  limite: number;
  totalPaginas: number;
  filtros: {
    busqueda?: string;
    estado?: string;
    peluqueroId?: string;
    fechaInicio?: string;
    fechaFin?: string;
  };
  resumen: ResumenReservasAdminDto;
}

// ============================================
// Admin: Creación Manual de Reservas (F-35, F-42, RN-17, T-066)
// ============================================

export const crearReservaManualAdminSchema = z
  .object({
    clienteId: z.string().uuid('El ID de cliente debe ser un UUID válido').optional(),
    nuevoCliente: z
      .object({
        nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(150),
        email: emailSchema,
        telefono: phoneSchema,
        password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').optional(),
      })
      .optional(),
    servicioId: z.string().uuid('El ID de servicio debe ser un UUID válido'),
    peluqueroId: z.string().uuid('El ID de peluquero debe ser un UUID válido').optional(),
    fechaHoraInicio: z
      .string()
      .datetime('La fecha y hora de inicio debe ser un string ISO 8601 válido')
      .or(z.date()),
    pagoEnLocal: z.boolean().optional().default(false),
    cobrarAlCrear: z.boolean().optional().default(true),
    medioPago: z.enum(['EFECTIVO', 'TARJETA', 'YAPE']).optional().default('EFECTIVO'),
  })
  .refine((data) => Boolean(data.clienteId || data.nuevoCliente), {
    message: 'Debe especificar un clienteId existente o los datos de un nuevoCliente.',
    path: ['clienteId'],
  });

export type CrearReservaManualAdminInput = z.input<typeof crearReservaManualAdminSchema>;
export type CrearReservaManualAdminDto = z.output<typeof crearReservaManualAdminSchema>;

// ============================================
// Admin: Reasignación de Peluquero (F-34, T-067)
// ============================================

export const reasignarReservaAdminSchema = z
  .object({
    peluqueroId: z.string().uuid('El ID de peluquero debe ser un UUID válido'),
  })
  .strict();

export type ReasignarReservaAdminInput = z.infer<typeof reasignarReservaAdminSchema>;

// ============================================
// Admin: Reembolso Manual de Reserva (F-40, RN-14, T-068)
// ============================================

export const reembolsarReservaAdminSchema = z
  .object({
    motivo: z.string().max(250).optional(),
  })
  .optional();

export type ReembolsarReservaAdminInput = z.infer<typeof reembolsarReservaAdminSchema>;

// ============================================
// Admin: Gestión de Clientes (F-38, T-069)
// ============================================

export const consultaClientesAdminSchema = z.object({
  busqueda: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  estado: z.enum(['TODOS', 'ACTIVOS', 'INACTIVOS']).optional().default('TODOS'),
  orden: z.enum(['ASC', 'DESC']).optional().default('DESC'),
  pagina: z.coerce.number().int().min(1).optional().default(1),
  limite: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type ConsultaClientesAdminQuery = z.infer<typeof consultaClientesAdminSchema>;
export type ConsultaClientesAdminInput = z.input<typeof consultaClientesAdminSchema>;

export interface ItemClienteAdminDto {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  rol: 'CLIENTE';
  activo: boolean;
  createdAt: string;
  totalReservas: number;
}

export interface ResumenClientesAdminDto {
  total: number;
  activos: number;
  inactivos: number;
}

export interface AdminClientesResponse {
  clientes: ItemClienteAdminDto[];
  total: number;
  pagina: number;
  totalPaginas: number;
  limite: number;
  resumen: ResumenClientesAdminDto;
}

// ============================================
// Reportes y Estadísticas (F-37, T-070 / T-071)
// ============================================

export const agrupacionPeriodoEnum = z.enum(['dia', 'semana', 'mes']);
export type AgrupacionPeriodo = z.infer<typeof agrupacionPeriodoEnum>;

export const consultaCitasPorPeriodoSchema = z.object({
  desde: z.string().min(1, 'La fecha desde es requerida'),
  hasta: z.string().min(1, 'La fecha hasta es requerida'),
  agrupacion: agrupacionPeriodoEnum.optional().default('dia'),
});

export type ConsultaCitasPorPeriodoQuery = z.infer<typeof consultaCitasPorPeriodoSchema>;
export type ConsultaCitasPorPeriodoInput = z.input<typeof consultaCitasPorPeriodoSchema>;

export const consultaServiciosMasSolicitadosSchema = z.object({
  desde: z.string().min(1, 'La fecha desde es requerida'),
  hasta: z.string().min(1, 'La fecha hasta es requerida'),
  limite: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export type ConsultaServiciosMasSolicitadosQuery = z.infer<typeof consultaServiciosMasSolicitadosSchema>;
export type ConsultaServiciosMasSolicitadosInput = z.input<typeof consultaServiciosMasSolicitadosSchema>;

export interface ItemCitasPorPeriodoDto {
  periodo: string;
  total: number;
  confirmadas: number;
  completadas: number;
  canceladas: number;
  noShow: number;
}

export interface ReporteCitasPorPeriodoResponse {
  agrupacion: AgrupacionPeriodo;
  desde: string;
  hasta: string;
  totalCitas: number;
  citas: ItemCitasPorPeriodoDto[];
}

export interface ItemServicioMasSolicitadoDto {
  servicioId: string;
  servicioNombre: string;
  totalReservas: number;
  ingresosEstimados: number;
  duracionTotalMinutos: number;
  porcentaje: number;
}

export interface ReporteServiciosMasSolicitadosResponse {
  desde: string;
  hasta: string;
  totalReservasPeriodo: number;
  servicios: ItemServicioMasSolicitadoDto[];
}

export const consultaTasaNoShowSchema = z.object({
  desde: z.string().min(1, 'La fecha desde es requerida'),
  hasta: z.string().min(1, 'La fecha hasta es requerida'),
});

export type ConsultaTasaNoShowQuery = z.infer<typeof consultaTasaNoShowSchema>;
export type ConsultaTasaNoShowInput = z.input<typeof consultaTasaNoShowSchema>;

export interface ReporteTasaNoShowResponse {
  desde: string;
  hasta: string;
  totalCitasEsperadas: number;
  totalNoShow: number;
  totalCompletadas: number;
  totalConfirmadas: number;
  tasaNoShow: number;
}

export const consultaOcupacionPeluquerosSchema = z.object({
  desde: z.string().min(1, 'La fecha desde es requerida'),
  hasta: z.string().min(1, 'La fecha hasta es requerida'),
  peluqueroId: z.string().uuid().optional(),
});

export type ConsultaOcupacionPeluquerosQuery = z.infer<typeof consultaOcupacionPeluquerosSchema>;
export type ConsultaOcupacionPeluquerosInput = z.input<typeof consultaOcupacionPeluquerosSchema>;

export interface ItemOcupacionPeluqueroDto {
  peluqueroId: string;
  peluqueroNombre: string;
  minutosDisponibles: number;
  minutosOcupados: number;
  totalReservas: number;
  tasaOcupacion: number;
}

export interface ReporteOcupacionPeluquerosResponse {
  desde: string;
  hasta: string;
  totalMinutosDisponibles: number;
  totalMinutosOcupados: number;
  tasaOcupacionPromedio: number;
  peluqueros: ItemOcupacionPeluqueroDto[];
}

export const consultaReportesAdminSchema = z.object({
  desde: z.string().min(1, 'La fecha desde es requerida'),
  hasta: z.string().min(1, 'La fecha hasta es requerida'),
  agrupacion: agrupacionPeriodoEnum.optional().default('dia'),
  limiteServicios: z.coerce.number().int().min(1).max(50).optional().default(10),
  peluqueroId: z.string().uuid().optional(),
});

export type ConsultaReportesAdminQuery = z.infer<typeof consultaReportesAdminSchema>;
export type ConsultaReportesAdminInput = z.input<typeof consultaReportesAdminSchema>;

export interface KpisReportesAdminDto {
  totalCitas: number;
  ingresosEstimados: number;
  tasaNoShow: number;
  ocupacionPromedio: number;
}

export interface AdminReportesResponse {
  desde: string;
  hasta: string;
  kpis: KpisReportesAdminDto;
  citasPorPeriodo: ReporteCitasPorPeriodoResponse;
  serviciosMasSolicitados: ReporteServiciosMasSolicitadosResponse;
  tasaNoShow: ReporteTasaNoShowResponse;
  ocupacionPeluqueros: ReporteOcupacionPeluquerosResponse;
}

// ============================================
// Configuración Global del Local (F-41, F-42, RN-13-bis, RN-17, T-073)
// ============================================

export const tipoAbonoEnum = z.enum(['PORCENTAJE', 'MONTO_FIJO']);
export type TipoAbono = z.infer<typeof tipoAbonoEnum>;

export const accionCancelacionTardiaEnum = z.enum(['BLOQUEAR', 'PERMITIR_CON_PENALIZACION']);
export type AccionCancelacionTardia = z.infer<typeof accionCancelacionTardiaEnum>;

export const tipoPenalizacionCancelacionEnum = z.enum(['PORCENTAJE', 'MONTO_FIJO']);
export type TipoPenalizacionCancelacion = z.infer<typeof tipoPenalizacionCancelacionEnum>;

export const tipoComisionBarberoEnum = z.enum(['PORCENTAJE', 'MONTO_FIJO']);
export type TipoComisionBarbero = z.infer<typeof tipoComisionBarberoEnum>;

export const configuracionAdminSchema = z.object({
  tipoAbono: tipoAbonoEnum.default('PORCENTAJE'),
  porcentajeAbono: z
    .coerce.number({ invalid_type_error: 'El porcentaje de abono debe ser numérico' })
    .min(0, 'El porcentaje de abono no puede ser menor a 0%')
    .max(100, 'El porcentaje de abono no puede ser mayor a 100%'),
  montoFijoAbono: z
    .coerce.number({ invalid_type_error: 'El monto fijo debe ser numérico' })
    .min(0, 'El monto fijo no puede ser negativo'),
  anticipacionMinimaHoras: z
    .coerce.number()
    .int('Debe ser un número entero')
    .min(0, 'La anticipación mínima no puede ser negativa')
    .max(168, 'La anticipación máxima permitida es 168 horas (7 días)'),
  horizonteMaximoDias: z
    .coerce.number()
    .int('Debe ser un número entero')
    .min(1, 'El horizonte debe ser al menos 1 día')
    .max(365, 'El horizonte no puede superar los 365 días'),
  limiteCancelacionHoras: z
    .coerce.number()
    .int('Debe ser un número entero')
    .min(0, 'El límite de cancelación no puede ser negativo')
    .max(168, 'El límite de cancelación no puede superar 168 horas'),
  ventanaReservaTemporalMinutos: z
    .coerce.number()
    .int('Debe ser un número entero')
    .min(1, 'La ventana temporal debe ser de al menos 1 minuto')
    .max(60, 'La ventana temporal no puede superar los 60 minutos'),
  permitirPagoEnLocalReservaManual: z
    .boolean({ invalid_type_error: 'Debe ser un valor booleano' }),
  accionCancelacionTardia: accionCancelacionTardiaEnum.default('BLOQUEAR'),
  tipoPenalizacionCancelacion: tipoPenalizacionCancelacionEnum.default('PORCENTAJE'),
  porcentajePenalizacionCancelacion: z
    .coerce.number({ invalid_type_error: 'El porcentaje de penalización debe ser numérico' })
    .min(0, 'El porcentaje de penalización no puede ser menor a 0%')
    .max(100, 'El porcentaje de penalización no puede ser mayor a 100%')
    .default(50),
  montoFijoPenalizacionCancelacion: z
    .coerce.number({ invalid_type_error: 'El monto fijo de penalización debe ser numérico' })
    .min(0, 'El monto fijo de penalización no puede ser negativo')
    .default(15),
  tipoComisionBarbero: tipoComisionBarberoEnum.default('PORCENTAJE'),
  porcentajeComisionBarbero: z
    .coerce.number({ invalid_type_error: 'El porcentaje de comisión debe ser numérico' })
    .min(0, 'El porcentaje de comisión no puede ser menor a 0%')
    .max(100, 'El porcentaje de comisión no puede ser mayor a 100%')
    .default(0),
  montoFijoComisionBarbero: z
    .coerce.number({ invalid_type_error: 'El monto fijo de comisión debe ser numérico' })
    .min(0, 'El monto fijo de comisión no puede ser negativo')
    .default(0),
});

export type ConfiguracionAdminDto = z.infer<typeof configuracionAdminSchema>;

export const actualizarConfiguracionAdminSchema = configuracionAdminSchema.partial();
export type ActualizarConfiguracionAdminInput = z.infer<typeof actualizarConfiguracionAdminSchema>;

export interface DesgloseCancelacionDto {
  esTardia: boolean;
  accion: AccionCancelacionTardia;
  montoAbonado: number;
  montoRetenido: number;
  montoReembolsado: number;
  porcentajeRetenido: number;
  culqiRefundId?: string | null;
  tipo?: 'ANULACION' | 'DEVOLUCION' | 'RETENCION_TOTAL';
  mensaje: string;
}

// ============================================
// Admin: Cobro Local & Caja Diaria
// ============================================

export const registrarCobroLocalSchema = z
  .object({
    medioPago: z.enum(['EFECTIVO', 'TARJETA', 'YAPE']),
    nota: z.string().max(250).optional(),
  })
  .strict();

export type RegistrarCobroLocalInput = z.infer<typeof registrarCobroLocalSchema>;

export const consultaCajaDiariaSchema = z.object({
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD')
    .optional(),
});

export type ConsultaCajaDiariaInput = z.infer<typeof consultaCajaDiariaSchema>;

export type TipoMovimientoCaja = 'INGRESO' | 'REEMBOLSO';
export type OrigenMovimientoCaja = 'WEB' | 'LOCAL';
export type MedioPagoCaja = 'EFECTIVO' | 'YAPE' | 'TARJETA';

export interface MovimientoCajaDto {
  id: string;
  reservaId: string;
  monto: number;
  medioPago: MedioPagoCaja;
  tipo: TipoMovimientoCaja;
  origen: OrigenMovimientoCaja;
  nota: string | null;
  createdAt: string;
  clienteNombre: string;
  servicioNombre: string;
  peluqueroNombre: string;
}

export interface PendienteCobroCajaDto {
  reservaId: string;
  fechaHoraInicio: string;
  estadoReserva: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  servicioNombre: string;
  peluqueroNombre: string;
  precioTotal: number;
  montoAbonado: number;
  saldoPendiente: number;
}

export interface CajaDiariaResponse {
  fecha: string;
  resumen: {
    totalIngresos: number;
    totalReembolsos: number;
    netoCaja: number;
    porMedioPago: {
      EFECTIVO: number;
      YAPE: number;
      TARJETA: number;
    };
    totalPorCobrarHoy: number;
  };
  movimientos: MovimientoCajaDto[];
  pendientesCobro: PendienteCobroCajaDto[];
}

// ============================================
// Admin: Reporte de Comisiones por Barbero
// ============================================

export const consultaComisionesBarberosSchema = z.object({
  desde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha desde debe tener el formato YYYY-MM-DD')
    .optional(),
  hasta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha hasta debe tener el formato YYYY-MM-DD')
    .optional(),
});

export type ConsultaComisionesBarberosInput = z.infer<typeof consultaComisionesBarberosSchema>;

export interface ComisionBarberoItemDto {
  peluqueroId: string;
  peluqueroNombre: string;
  peluqueroEmail: string;
  citasCompletadas: number;
  citasConfirmadas: number;
  totalCitas: number;
  ingresosGenerados: number;
  comisionAPagar: number;
  gananciaLocal: number;
}

export interface ComisionesBarberosResponse {
  desde: string;
  hasta: string;
  reglaAplicada: {
    tipo: TipoComisionBarbero;
    porcentaje: number;
    montoFijo: number;
  };
  totales: {
    totalCitasComputables: number;
    totalIngresosGenerados: number;
    totalAPagarBarberos: number;
    gananciaNetaLocal: number;
  };
  barberos: ComisionBarberoItemDto[];
}

// ============================================
// SaaS Multi-tenant: Barberías
// ============================================

export const slugBarberiaSchema = z
  .string()
  .min(2, 'El identificador debe tener al menos 2 caracteres')
  .max(60, 'El identificador no puede superar 60 caracteres')
  .regex(/^[a-z0-9-]+$/, 'Solo letras minúsculas, números y guiones');

export const crearBarberiaSuperAdminSchema = z
  .object({
    nombre: z.string().min(2).max(150),
    slug: slugBarberiaSchema,
    emailContacto: emailSchema.optional().or(z.literal('')),
    telefono: z.string().max(30).optional().or(z.literal('')),
    direccion: z.string().max(255).optional().or(z.literal('')),
    colorAcento: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Color hexadecimal inválido')
      .optional()
      .default('#C8A252'),
    adminNombre: z.string().min(2).max(150),
    adminEmail: emailSchema,
    adminTelefono: z.string().min(6).max(20),
    adminPassword: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  })
  .strict();

export type CrearBarberiaSuperAdminInput = z.infer<typeof crearBarberiaSuperAdminSchema>;

export const actualizarIdentidadBarberiaSchema = z
  .object({
    nombre: z.string().min(2).max(150).optional(),
    logoUrl: z.string().max(500000).nullable().optional(),
    colorAcento: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Color hexadecimal inválido')
      .optional(),
    emailContacto: emailSchema.nullable().optional().or(z.literal('')),
    telefono: z.string().max(30).nullable().optional(),
    direccion: z.string().max(255).nullable().optional(),
  })
  .strict();

export type ActualizarIdentidadBarberiaInput = z.infer<typeof actualizarIdentidadBarberiaSchema>;

export const actualizarCredencialesCulqiSchema = z
  .object({
    culqiPublicKey: z.string().max(150).nullable().optional(),
    culqiSecretKey: z.string().max(200).nullable().optional(),
    culqiWebhookSecret: z.string().max(200).nullable().optional(),
    culqiWebhookUsername: z.string().max(100).nullable().optional(),
    culqiWebhookPassword: z.string().max(200).nullable().optional(),
  })
  .strict();

export type ActualizarCredencialesCulqiInput = z.infer<typeof actualizarCredencialesCulqiSchema>;

export const actualizarCredencialesSmtpSchema = z
  .object({
    smtpHost: z.string().max(255).nullable().optional(),
    smtpPort: z.coerce.number().int().min(1).max(65535).nullable().optional(),
    smtpSecure: z.boolean().nullable().optional(),
    smtpUser: z.string().max(255).nullable().optional(),
    smtpPass: z.string().max(255).nullable().optional(),
    brevoApiKey: z.string().max(512).nullable().optional(),
    emailFrom: z.string().max(255).nullable().optional(),
    plantillaEmail: z.string().min(1).max(50).optional(),
  })
  .strict();

export type ActualizarCredencialesSmtpInput = z.infer<typeof actualizarCredencialesSmtpSchema>;

export const actualizarEstadoBarberiaSchema = z
  .object({
    activa: z.boolean(),
  })
  .strict();

export type ActualizarEstadoBarberiaInput = z.infer<typeof actualizarEstadoBarberiaSchema>;

export interface BarberiaPublicaDto {
  id: string;
  slug: string;
  nombre: string;
  logoUrl: string | null;
  colorAcento: string;
  telefono: string | null;
  direccion: string | null;
  emailContacto: string | null;
  culqiPublicKey: string | null;
  activa: boolean;
}

export interface BarberiaAdminDto extends BarberiaPublicaDto {
  tieneCulqiSecretKey: boolean;
  tieneCulqiWebhookSecret: boolean;
  culqiWebhookUsername: string | null;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecure: boolean | null;
  smtpUser: string | null;
  tieneSmtpPass: boolean;
  tieneBrevoApiKey: boolean;
  emailFrom: string | null;
  plantillaEmail: string;
  dominioCustom: string | null;
  createdAt: string;
}

export interface BarberiaSuperAdminItemDto extends BarberiaAdminDto {
  totalUsuarios: number;
  totalBarberos: number;
  totalReservas: number;
}




