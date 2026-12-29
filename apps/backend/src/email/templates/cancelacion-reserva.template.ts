export interface DatosCancelacionReservaEmail {
  clienteNombre: string;
  clienteEmail: string;
  reservaId: string;
  servicioNombre: string;
  servicioDuracionMinutos: number;
  peluqueroNombre: string;
  fechaHoraInicio: Date | string;
  fechaHoraFin: Date | string;
  precioTotal: number | string;
  montoAbonado: number | string;
  montoReembolsado: number | string;
  montoRetenido: number | string;
  esTardia?: boolean;
  motivo?: string;
  frontendUrl?: string;
  barberiaNombre?: string;
  barberiaSlug?: string;
}

export interface EmailGenerado {
  asunto: string;
  contenido: string;
  contenidoHtml: string;
}

/**
 * Formatea una fecha en zona horaria de Perú (America/Lima)
 */
function formatearFechaLima(fecha: Date | string): string {
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha;
  const opciones: Intl.DateTimeFormatOptions = {
    timeZone: 'America/Lima',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  };
  const str = d.toLocaleDateString('es-PE', opciones);
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Formatea la hora en zona horaria de Perú (America/Lima) ej. 15:30
 */
function formatearHoraLima(fecha: Date | string): string {
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha;
  return d.toLocaleTimeString('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * Formatea valores numéricos a dos decimales de moneda PEN (S/ 0.00)
 */
function formatearMonto(monto: number | string): string {
  const num = typeof monto === 'string' ? parseFloat(monto) : monto;
  return Number.isNaN(num) ? '0.00' : num.toFixed(2);
}

/**
 * Genera el correo de notificación de cancelación y reembolso de reserva.
 */
export function generarEmailCancelacionReserva(
  datos: DatosCancelacionReservaEmail,
): EmailGenerado {
  const fechaStr = formatearFechaLima(datos.fechaHoraInicio);
  const horaInicioStr = formatearHoraLima(datos.fechaHoraInicio);
  const horaFinStr = formatearHoraLima(datos.fechaHoraFin);

  const montoAbonadoNum = parseFloat(String(datos.montoAbonado)) || 0;
  const montoReembolsadoNum = parseFloat(String(datos.montoReembolsado)) || 0;
  const montoRetenidoNum = parseFloat(String(datos.montoRetenido)) || 0;

  const tieneReembolsoTotal = montoReembolsadoNum > 0 && montoRetenidoNum <= 0.001;
  const tieneReembolsoParcial = montoReembolsadoNum > 0 && montoRetenidoNum > 0.001;
  const sinReembolso = montoReembolsadoNum <= 0.001;

  const baseUrl = datos.frontendUrl || 'http://localhost:5173';
  const barberiaNombre = datos.barberiaNombre?.trim() || 'Barbería Sodix';
  const barberiaNombreMayus = barberiaNombre.toUpperCase();
  const slugPath =
    datos.barberiaSlug && datos.barberiaSlug !== 'sodix'
      ? `/b/${datos.barberiaSlug}`
      : '';
  const urlReservar = `${baseUrl.replace(/\/$/, '')}${slugPath}/reservar`;
  const codigoReservaCorto = datos.reservaId.slice(0, 8).toUpperCase();

  let asunto = '';
  let badgeHtml = '';
  let seccionFinancieraHtml = '';
  let textoFinanciero = '';

  if (tieneReembolsoTotal) {
    asunto = `Confirmación de Cancelación y Reembolso — ${barberiaNombre} [#${codigoReservaCorto}]`;
    badgeHtml = `
      <div style="display: inline-block; background-color: #ecfdf5; border: 1px solid #10b981; color: #065f46; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; margin-bottom: 16px; text-transform: uppercase;">
        ✓ Cancelada — Reembolso Total Procesado
      </div>
    `;
    seccionFinancieraHtml = `
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
        <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #0f172a; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
          💰 Detalle de la Devolución
        </h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Monto Abonado Original:</td>
            <td style="padding: 6px 0; font-weight: 600; text-align: right; color: #0f172a;">S/ ${formatearMonto(montoAbonadoNum)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Monto Reembolsado a tu cuenta:</td>
            <td style="padding: 6px 0; font-weight: 700; text-align: right; color: #16a34a; font-size: 15px;">S/ ${formatearMonto(montoReembolsadoNum)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Penalización / Retención:</td>
            <td style="padding: 6px 0; text-align: right; color: #64748b;">S/ 0.00</td>
          </tr>
        </table>
        <div style="margin-top: 12px; padding: 10px 14px; background-color: #ecfdf5; border-left: 4px solid #10b981; border-radius: 4px;">
          <p style="margin: 0; font-size: 13px; font-weight: 600; color: #065f46;">✓ Devolución del 100% efectuada</p>
          <p style="margin: 3px 0 0; font-size: 12px; color: #047857;">La orden de reembolso fue enviada a tu medio de pago original. Los tiempos de acreditación bancaria dependen de tu entidad (habitualmente de 24 a 72 horas hábiles o inmediato según tu banco/Yape).</p>
        </div>
      </div>
    `;
    textoFinanciero = `
DETALLE DE LA DEVOLUCIÓN:
- Monto Abonado Original: S/ ${formatearMonto(montoAbonadoNum)}
- Monto Reembolsado a tu cuenta: S/ ${formatearMonto(montoReembolsadoNum)}
- Penalización aplicada: S/ 0.00
✓ REEMBOLSO TOTAL: La devolución fue enviada a tu medio de pago original (acreditación habitual en 24 a 72 hrs hábiles según tu banco/Yape).
    `.trim();
  } else if (tieneReembolsoParcial) {
    asunto = `Cancelación de Reserva y Reembolso Parcial — ${barberiaNombre} [#${codigoReservaCorto}]`;
    badgeHtml = `
      <div style="display: inline-block; background-color: #fffbeb; border: 1px solid #f59e0b; color: #92400e; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; margin-bottom: 16px; text-transform: uppercase;">
        ⚠️ Cancelada — Reembolso Parcial por Penalización Tardía
      </div>
    `;
    seccionFinancieraHtml = `
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
        <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #0f172a; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
          💰 Detalle de la Devolución y Penalización
        </h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Monto Abonado Original:</td>
            <td style="padding: 6px 0; font-weight: 600; text-align: right; color: #0f172a;">S/ ${formatearMonto(montoAbonadoNum)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Monto Reembolsado:</td>
            <td style="padding: 6px 0; font-weight: 700; text-align: right; color: #16a34a; font-size: 15px;">S/ ${formatearMonto(montoReembolsadoNum)}</td>
          </tr>
          <tr style="border-top: 1px dashed #cbd5e1;">
            <td style="padding: 6px 0; color: #b45309;">Penalización retenida por cancelación tardía:</td>
            <td style="padding: 6px 0; font-weight: 700; text-align: right; color: #b45309;">S/ ${formatearMonto(montoRetenidoNum)}</td>
          </tr>
        </table>
        <div style="margin-top: 12px; padding: 10px 14px; background-color: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 4px;">
          <p style="margin: 0; font-size: 13px; font-weight: 600; color: #92400e;">⚠️ Aplicación de política por cancelación tardía</p>
          <p style="margin: 3px 0 0; font-size: 12px; color: #b45309;">Al cancelarse fuera del plazo regular, se aplicó la retención correspondiente por el turno bloqueado. El importe de S/ ${formatearMonto(montoReembolsadoNum)} fue devuelto a tu método de pago original.</p>
        </div>
      </div>
    `;
    textoFinanciero = `
DETALLE DE LA DEVOLUCIÓN:
- Monto Abonado Original: S/ ${formatearMonto(montoAbonadoNum)}
- Monto Reembolsado a tu cuenta: S/ ${formatearMonto(montoReembolsadoNum)}
- Penalización retenida (Cancelación tardía): S/ ${formatearMonto(montoRetenidoNum)}
⚠️ REEMBOLSO PARCIAL: Al cancelarse fuera de plazo se aplicó la penalización del local. El monto de S/ ${formatearMonto(montoReembolsadoNum)} fue devuelto a tu medio de pago.
    `.trim();
  } else {
    // Sin reembolso (Retención 100% o sin pago previo)
    asunto = `Cancelación de Reserva — ${barberiaNombre} [#${codigoReservaCorto}]`;
    badgeHtml = `
      <div style="display: inline-block; background-color: #f1f5f9; border: 1px solid #cbd5e1; color: #475569; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; margin-bottom: 16px; text-transform: uppercase;">
        ✕ Reserva Cancelada ${montoAbonadoNum > 0 ? '(Sin Reembolso)' : ''}
      </div>
    `;

    if (montoAbonadoNum > 0) {
      seccionFinancieraHtml = `
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
          <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: #0f172a; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
            💰 Estado Financiero
          </h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Monto Abonado:</td>
              <td style="padding: 6px 0; font-weight: 600; text-align: right; color: #0f172a;">S/ ${formatearMonto(montoAbonadoNum)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Monto Reembolsado:</td>
              <td style="padding: 6px 0; font-weight: 600; text-align: right; color: #64748b;">S/ 0.00</td>
            </tr>
            <tr style="border-top: 1px dashed #cbd5e1;">
              <td style="padding: 6px 0; color: #b45309;">Retención por cancelación tardía:</td>
              <td style="padding: 6px 0; font-weight: 700; text-align: right; color: #b45309;">S/ ${formatearMonto(montoRetenidoNum || montoAbonadoNum)}</td>
            </tr>
          </table>
          <div style="margin-top: 12px; padding: 10px 14px; background-color: #fff1f2; border-left: 4px solid #f43f5e; border-radius: 4px;">
            <p style="margin: 0; font-size: 13px; font-weight: 600; color: #9f1239;">Abono no reembolsable</p>
            <p style="margin: 3px 0 0; font-size: 12px; color: #be123c;">Conforme a la política del local, las cancelaciones efectuadas fuera del plazo de anticipación no están sujetas a devolución.</p>
          </div>
        </div>
      `;
      textoFinanciero = `
ESTADO FINANCIERO:
- Monto Abonado: S/ ${formatearMonto(montoAbonadoNum)}
- Monto Reembolsado: S/ 0.00
- Retención por cancelación tardía: S/ ${formatearMonto(montoRetenidoNum || montoAbonadoNum)}
(Cancelación fuera del plazo permitido: abono retenido según la política del local).
      `.trim();
    } else {
      seccionFinancieraHtml = `
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 14px; color: #475569;">La reserva no contaba con abono previo registrado. El horario ha quedado liberado en el sistema.</p>
        </div>
      `;
      textoFinanciero = `La reserva no contaba con pagos registrados. El horario ha quedado liberado.`;
    }
  }

  // Plantilla HTML Completa
  const contenidoHtml = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${asunto}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f1f5f9; padding: 24px 12px;">
    <tr>
      <td align="center">
        <!-- Contenedor Principal -->
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          
          <!-- Header Branding -->
          <tr>
            <td style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 24px; text-align: center; border-bottom: 3px solid #d97706;">
              <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #f59e0b; letter-spacing: 1.5px;">${barberiaNombreMayus}</h1>
              <p style="margin: 6px 0 0; color: #94a3b8; font-size: 13px; text-transform: uppercase; letter-spacing: 1px;">Corte & Estilo Tradicional</p>
            </td>
          </tr>

          <!-- Contenido -->
          <tr>
            <td style="padding: 28px 24px;">
              
              <!-- Badge de estado -->
              ${badgeHtml}

              <h2 style="margin: 0 0 12px 0; color: #0f172a; font-size: 20px; font-weight: 700;">¡Hola, ${datos.clienteNombre}!</h2>
              <p style="margin: 0 0 20px 0; color: #475569; font-size: 15px; line-height: 1.5;">
                Te confirmamos que tu cita en <strong>${barberiaNombre}</strong> ha sido cancelada. A continuación encontrarás el resumen de la cita y el estado de tu cuenta:
              </p>

              <!-- Tarjeta Resumen de la Cita Cancelada -->
              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin-bottom: 20px;">
                <h3 style="margin: 0 0 14px 0; font-size: 14px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
                  📋 Datos de la Cita Cancelada
                </h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; width: 35%;">Servicio:</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${datos.servicioNombre} <span style="font-size: 12px; color: #64748b; font-weight: normal;">(${datos.servicioDuracionMinutos} min)</span></td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Barbero:</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${datos.peluqueroNombre}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Fecha Original:</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${fechaStr}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Horario:</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #475569;">${horaInicioStr} - ${horaFinStr}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Código:</td>
                    <td style="padding: 6px 0; font-family: monospace; color: #475569;">#${codigoReservaCorto}</td>
                  </tr>
                </table>
              </div>

              <!-- Sección Financiera de Devolución -->
              ${seccionFinancieraHtml}

              <!-- Botón CTA para agendar de nuevo -->
              <div style="text-align: center; margin: 28px 0 24px;">
                <a href="${urlReservar}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 28px; border-radius: 8px; border: 1px solid #d97706; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                  Agendar una Nueva Cita →
                </a>
              </div>

              <!-- Aviso por Emergencias o Consultas -->
              <div style="border-top: 1px solid #e2e8f0; padding-top: 18px; margin-top: 20px;">
                <p style="margin: 0; font-size: 13px; color: #64748b; line-height: 1.5;">
                  ¿Tuviste un imprevisto mayor o emergencia comprobable? Puedes comunicarte directamente con la administración de ${barberiaNombre} para atender tu situación.
                </p>
              </div>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 24px; text-align: center;">
              <p style="margin: 0; font-size: 13px; font-weight: 600; color: #0f172a;">${barberiaNombre}</p>
              <p style="margin: 4px 0 0; font-size: 12px; color: #94a3b8;">Este es un correo automático generado por el sistema. Por favor no respondas a este mensaje.</p>
              <p style="margin: 8px 0 0; font-size: 11px; color: #cbd5e1;">© ${new Date().getFullYear()} ${barberiaNombre}. Todos los derechos reservados.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  // Fallback Texto Plano
  const contenido = `
¡Hola, ${datos.clienteNombre}!

Te confirmamos que tu cita en ${barberiaNombre} ha sido cancelada.

DATOS DE LA CITA CANCELADA:
- Servicio: ${datos.servicioNombre} (${datos.servicioDuracionMinutos} min)
- Barbero: ${datos.peluqueroNombre}
- Fecha: ${fechaStr}
- Horario: ${horaInicioStr} - ${horaFinStr}
- Código de Reserva: #${codigoReservaCorto}

${textoFinanciero}

Puedes agendar una nueva cita cuando gustes ingresando a:
${urlReservar}

Si tuviste una emergencia médica o causa de fuerza mayor, contáctate directamente con la administración de la barbería.

Atentamente,
${barberiaNombre}
  `.trim();

  return {
    asunto,
    contenido,
    contenidoHtml,
  };
}
