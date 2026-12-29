import type { ColumnType, Generated } from 'kysely';

export type RolUsuario = 'CLIENTE' | 'PELUQUERO' | 'ADMINISTRADOR' | 'SUPER_ADMIN';
export type EstadoReserva =
  'PENDIENTE_PAGO' | 'CONFIRMADA' | 'COMPLETADA' | 'CANCELADA' | 'NO_SHOW';
export type MedioPago = 'TARJETA' | 'YAPE' | 'EFECTIVO';
export type EstadoPago = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'REEMBOLSADO' | 'ANULADO';
export type TipoExcepcion = 'CIERRE' | 'HORARIO_ESPECIAL';
export type TipoMovimientoCajaDb = 'INGRESO' | 'REEMBOLSO';
export type OrigenMovimientoCajaDb = 'WEB' | 'LOCAL';

export interface BarberiasTable {
  id: Generated<string>;
  slug: string;
  nombre: string;
  logo_url: string | null;
  color_acento: Generated<string>;
  telefono: string | null;
  direccion: string | null;
  email_contacto: string | null;
  culqi_public_key: string | null;
  culqi_secret_key_enc: string | null;
  culqi_webhook_secret_enc: string | null;
  culqi_webhook_username: string | null;
  culqi_webhook_password_enc: string | null;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_secure: boolean | null;
  smtp_user: string | null;
  smtp_pass_enc: string | null;
  brevo_api_key_enc: string | null;
  email_from: string | null;
  plantilla_email: Generated<string>;
  dominio_custom: string | null;
  activa: Generated<boolean>;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface UsuariosTable {
  id: Generated<string>;
  barberia_id?: string;
  nombre: string;
  email: string;
  telefono: string | null;
  password_hash: string | null;
  rol: RolUsuario;
  activo: Generated<boolean>;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface CuentasExternasTable {
  id: Generated<string>;
  usuario_id: string;
  proveedor: string;
  id_externo: string;
  created_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface PerfilesPeluqueroTable {
  usuario_id: string;
  especialidad: string | null;
  bio: string | null;
  foto_url: string | null;
}

export interface ServiciosTable {
  id: Generated<string>;
  barberia_id?: string;
  nombre: string;
  descripcion: string | null;
  duracion_minutos: number;
  precio: string;
  activo: Generated<boolean>;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface HorariosLaboralesTable {
  id: Generated<string>;
  barberia_id?: string;
  peluquero_id: string;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
}

export interface ExcepcionesHorarioTable {
  id: Generated<string>;
  barberia_id?: string;
  peluquero_id: string | null;
  fecha: ColumnType<Date, Date | string, Date | string>;
  tipo: TipoExcepcion;
  hora_inicio: string | null;
  hora_fin: string | null;
  motivo: string | null;
}

export interface ReservasTable {
  id: Generated<string>;
  barberia_id?: string;
  cliente_id: string;
  peluquero_id: string;
  servicio_id: string;
  fecha_hora_inicio: ColumnType<Date, Date | string, Date | string>;
  fecha_hora_fin: ColumnType<Date, Date | string, Date | string>;
  precio_snapshot: string;
  duracion_snapshot_minutos: number;
  estado: Generated<EstadoReserva>;
  reserva_origen_id: string | null;
  reprogramada_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null | undefined>;
  contador_reprogramaciones: ColumnType<number, number | undefined, number | undefined>;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface PagosTable {
  id: Generated<string>;
  barberia_id?: string;
  reserva_id: string;
  monto_abono: string;
  saldo_pendiente: Generated<string>;
  medio_pago: MedioPago;
  estado: Generated<EstadoPago>;
  culqi_charge_id: string | null;
  culqi_refund_id: string | null;
  monto_reembolsado: string | null;
  monto_retenido: string | null;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface ConfiguracionTable {
  barberia_id?: string;
  clave: string;
  valor: string;
  updated_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface MovimientosCajaTable {
  id: Generated<string>;
  barberia_id?: string;
  reserva_id: string;
  monto: string;
  medio_pago: MedioPago;
  tipo: TipoMovimientoCajaDb;
  origen: OrigenMovimientoCajaDb;
  nota: string | null;
  registrado_por_id: string | null;
  created_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface Database {
  barberias: BarberiasTable;
  usuarios: UsuariosTable;
  cuentas_externas: CuentasExternasTable;
  perfiles_peluquero: PerfilesPeluqueroTable;
  servicios: ServiciosTable;
  horarios_laborales: HorariosLaboralesTable;
  excepciones_horario: ExcepcionesHorarioTable;
  reservas: ReservasTable;
  pagos: PagosTable;
  configuracion: ConfiguracionTable;
  movimientos_caja: MovimientosCajaTable;
}
