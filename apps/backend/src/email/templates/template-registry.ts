import {
  generarEmailConfirmacionReserva,
  type DatosConfirmacionReservaEmail,
  type EmailGenerado,
} from './confirmacion-reserva.template';
import {
  generarEmailCancelacionReserva,
  type DatosCancelacionReservaEmail,
} from './cancelacion-reserva.template';

export interface PlantillaEmailSet {
  confirmacion: (datos: DatosConfirmacionReservaEmail) => EmailGenerado;
  cancelacion: (datos: DatosCancelacionReservaEmail) => EmailGenerado;
}

/**
 * Plantilla alternativa minimalista/compacta (ejemplo de desacoplamiento por barbería).
 */
function generarConfirmacionCompacta(datos: DatosConfirmacionReservaEmail): EmailGenerado {
  const fecha = new Date(datos.fechaHoraInicio).toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const total = Number(datos.precioTotal).toFixed(2);
  const abonado = Number(datos.montoAbonado).toFixed(2);
  const saldo = Number(datos.saldoPendiente).toFixed(2);

  const barberiaNombre = datos.barberiaNombre?.trim() || 'Barbería Sodix';
  const asunto = `Comprobante de reserva #${datos.reservaId.slice(0, 8).toUpperCase()} — ${barberiaNombre}`;
  const contenido = [
    `Hola ${datos.clienteNombre}, tu cita en ${barberiaNombre} está confirmada.`,
    `Servicio: ${datos.servicioNombre}`,
    `Barbero: ${datos.peluqueroNombre}`,
    `Fecha y hora: ${fecha}`,
    `Total: S/ ${total} | Abonado: S/ ${abonado} | Saldo: S/ ${saldo}`,
  ].join('\n');

  const contenidoHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px;">
      <h2 style="margin: 0 0 8px; color: #111827;">${barberiaNombre}</h2>
      <p style="margin: 0 0 16px; color: #4b5563;">Hola <strong>${datos.clienteNombre}</strong>, tu boleta resumen:</p>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr><td style="padding: 6px 0; color: #6b7280;">Servicio</td><td style="text-align: right;"><strong>${datos.servicioNombre}</strong></td></tr>
        <tr><td style="padding: 6px 0; color: #6b7280;">Barbero</td><td style="text-align: right;">${datos.peluqueroNombre}</td></tr>
        <tr><td style="padding: 6px 0; color: #6b7280;">Fecha</td><td style="text-align: right;">${fecha}</td></tr>
        <tr><td style="padding: 6px 0; color: #6b7280; border-top: 1px solid #e5e7eb;">Total</td><td style="text-align: right; border-top: 1px solid #e5e7eb;"><strong>S/ ${total}</strong></td></tr>
        <tr><td style="padding: 4px 0; color: #6b7280;">Abonado</td><td style="text-align: right;">S/ ${abonado}</td></tr>
        <tr><td style="padding: 4px 0; color: #6b7280;">Saldo pendiente</td><td style="text-align: right;"><strong>S/ ${saldo}</strong></td></tr>
      </table>
    </div>
  `.trim();

  return { asunto, contenido, contenidoHtml };
}

/**
 * Registro central de plantillas de correo/boleta por barbería.
 * Para darle un formato exclusivo a cualquier barbería en el futuro:
 *   1. Crea su archivo de template en esta carpeta.
 *   2. Regístralo aquí bajo su clave (ej. 'barberia-reyes').
 *   3. Asigna barberias.plantilla_email = 'barberia-reyes' en la BD.
 */
const REGISTRO_PLANTILLAS: Record<string, PlantillaEmailSet> = {
  default: {
    confirmacion: generarEmailConfirmacionReserva,
    cancelacion: generarEmailCancelacionReserva,
  },
  compacto: {
    confirmacion: generarConfirmacionCompacta,
    cancelacion: generarEmailCancelacionReserva,
  },
};

export function resolverPlantillaEmail(clave?: string | null): PlantillaEmailSet {
  if (clave && REGISTRO_PLANTILLAS[clave]) {
    return REGISTRO_PLANTILLAS[clave];
  }
  return REGISTRO_PLANTILLAS.default;
}

export function listarClavesPlantillasEmail(): string[] {
  return Object.keys(REGISTRO_PLANTILLAS);
}
