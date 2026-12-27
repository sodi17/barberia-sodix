export interface CargoParams {
  token: string;
  montoCentavos: number;
  moneda: string;
  email: string;
  descripcion: string;
  metadata?: Record<string, string>;
  secretKeyOverride?: string;
}

export interface ResultadoCargo {
  id: string; // ID del cargo devuelto por la pasarela (ej. chr_test_...)
  montoCentavos: number;
  moneda: string;
  estado: 'APROBADO' | 'RECHAZADO' | 'PENDIENTE';
  proveedor: 'CULQI' | 'MERCADOPAGO';
  rawResponse?: any;
}

export interface ReembolsoParams {
  cargoId: string;
  montoCentavos: number;
  motivo?: string;
  secretKeyOverride?: string;
}

export interface ResultadoReembolso {
  id: string; // ID del reembolso o anulación
  estado: 'REEMBOLSADO' | 'ANULADO' | 'FALLIDO';
  tipo?: 'ANULACION' | 'DEVOLUCION';
  montoCentavos: number;
  proveedor: 'CULQI' | 'MERCADOPAGO';
}

export interface IPaymentGateway {
  crearCargo(params: CargoParams): Promise<ResultadoCargo>;
  crearReembolso(params: ReembolsoParams): Promise<ResultadoReembolso>;
  validarFirmaWebhook(payload: any, signature: string): boolean;
}

export const PAYMENT_GATEWAY = 'PAYMENT_GATEWAY';
