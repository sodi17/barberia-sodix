export interface DatosConfirmacionReservaEmail {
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
  saldoPendiente: number | string;
  medioPago?: string;
  limiteCancelacionHoras?: number;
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
  // Capitalizar la primera letra del día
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
 * Genera el correo de confirmación de reserva (asunto, texto plano y HTML responsive)
 */
export function generarEmailConfirmacionReserva(
  datos: DatosConfirmacionReservaEmail,
): EmailGenerado {
  const fechaStr = formatearFechaLima(datos.fechaHoraInicio);
  const horaInicioStr = formatearHoraLima(datos.fechaHoraInicio);
  const horaFinStr = formatearHoraLima(datos.fechaHoraFin);

  const precioTotalNum = parseFloat(String(datos.precioTotal)) || 0;
  const montoAbonadoNum = parseFloat(String(datos.montoAbonado)) || 0;
  const saldoPendienteNum = parseFloat(String(datos.saldoPendiente)) || 0;

  const esPagoTotal = saldoPendienteNum <= 0.001;
  const limiteHoras = datos.limiteCancelacionHoras ?? 2;
  const baseUrl = datos.frontendUrl || 'http://localhost:5173';
  const barberiaNombre = datos.barberiaNombre?.trim() || 'Barbería Sodix';
  const barberiaNombreMayus = barberiaNombre.toUpperCase();
  const slugPath =
    datos.barberiaSlug && datos.barberiaSlug !== 'sodix'
      ? `/b/${datos.barberiaSlug}`
      : '';
  const urlMisReservas = `${baseUrl.replace(/\/$/, '')}${slugPath}/mis-reservas`;
  const medioPagoStr = datos.medioPago ? ` (${datos.medioPago.toUpperCase()})` : '';

  const codigoReservaCorto = datos.reservaId.slice(0, 8).toUpperCase();
  const asunto = `¡Tu cita en ${barberiaNombre} está confirmada! [#${codigoReservaCorto}]`;

  // 1. Sección de pago dinámica para el HTML
  let seccionPagoHtml = '';
  if (esPagoTotal) {
    seccionPagoHtml = `
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Precio Total del Servicio:</td>
            <td style="padding: 6px 0; font-weight: 600; text-align: right; color: #0f172a;">S/ ${formatearMonto(precioTotalNum)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Monto Pagado Online${medioPagoStr}:</td>
            <td style="padding: 6px 0; font-weight: 700; text-align: right; color: #16a34a;">S/ ${formatearMonto(montoAbonadoNum)}</td>
          </tr>
        </table>
        <div style="margin-top: 12px; padding: 10px 14px; background-color: #ecfdf5; border-left: 4px solid #10b981; border-radius: 4px;">
          <p style="margin: 0; font-size: 13px; font-weight: 600; color: #065f46;">✓ SERVICIO PAGADO AL 100%</p>
          <p style="margin: 3px 0 0; font-size: 12px; color: #047857;">Tu cita ya se encuentra totalmente cubierta. No tienes ningún saldo pendiente por pagar en el local.</p>
        </div>
      </div>
    `;
  } else {
    seccionPagoHtml = `
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Precio Total del Servicio:</td>
            <td style="padding: 6px 0; font-weight: 600; text-align: right; color: #0f172a;">S/ ${formatearMonto(precioTotalNum)}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Monto Abonado Online${medioPagoStr}:</td>
            <td style="padding: 6px 0; font-weight: 600; text-align: right; color: #16a34a;">S/ ${formatearMonto(montoAbonadoNum)}</td>
          </tr>
          <tr style="border-top: 1px dashed #cbd5e1;">
            <td style="padding: 8px 0 6px; font-weight: 600; color: #0f172a;">Saldo restante en el local:</td>
            <td style="padding: 8px 0 6px; font-weight: 700; text-align: right; color: #d97706; font-size: 15px;">S/ ${formatearMonto(saldoPendienteNum)}</td>
          </tr>
        </table>
        <div style="margin-top: 12px; padding: 10px 14px; background-color: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 4px;">
          <p style="margin: 0; font-size: 13px; font-weight: 600; color: #92400e;">⏳ Saldo a cancelar al finalizar tu cita</p>
          <p style="margin: 3px 0 0; font-size: 12px; color: #b45309;">El saldo de S/ ${formatearMonto(saldoPendienteNum)} se abona directamente en la barbería al finalizar tu servicio (Efectivo, Yape o Tarjeta).</p>
        </div>
      </div>
    `;
  }

  // 2. Plantilla HTML Completa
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
              <div style="display: inline-block; background-color: #ecfdf5; border: 1px solid #10b981; color: #065f46; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; margin-bottom: 16px; text-transform: uppercase;">
                ✓ Cita Confirmada y Pagada
              </div>

              <h2 style="margin: 0 0 12px 0; color: #0f172a; font-size: 20px; font-weight: 700;">¡Hola, ${datos.clienteNombre}!</h2>
              <p style="margin: 0 0 20px 0; color: #475569; font-size: 15px; line-height: 1.5;">
                Tu reserva ha sido registrada y confirmada exitosamente. A continuación encontrarás todos los detalles de tu cita:
              </p>

              <!-- Tarjeta Resumen de la Cita -->
              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin-bottom: 20px;">
                <h3 style="margin: 0 0 14px 0; font-size: 14px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
                  📋 Resumen de tu Cita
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
                    <td style="padding: 6px 0; color: #64748b;">Fecha:</td>
                    <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${fechaStr}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Horario:</td>
                    <td style="padding: 6px 0; font-weight: 700; color: #d97706;">${horaInicioStr} - ${horaFinStr}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Código Cita:</td>
                    <td style="padding: 6px 0; font-family: monospace; color: #475569;">#${codigoReservaCorto}</td>
                  </tr>
                </table>
              </div>

              <!-- Sección Dinámica de Pago -->
              ${seccionPagoHtml}

              <!-- Botón CTA -->
              <div style="text-align: center; margin: 28px 0 24px;">
                <a href="${urlMisReservas}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 28px; border-radius: 8px; border: 1px solid #d97706; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                  Ver mi Reserva en Línea →
                </a>
              </div>

              <!-- Indicaciones y Políticas -->
              <div style="border-top: 1px solid #e2e8f0; padding-top: 18px; margin-top: 20px;">
                <h4 style="margin: 0 0 10px 0; font-size: 13px; font-weight: 700; color: #0f172a; text-transform: uppercase;">
                  📌 Información Importante
                </h4>
                <ul style="margin: 0; padding-left: 18px; color: #64748b; font-size: 13px; line-height: 1.6;">
                  <li>Te sugerimos llegar entre <strong>5 y 10 minutos antes</strong> de tu hora pactada para iniciar puntualmente.</li>
                  <li>Si necesitas <strong>reprogramar o cancelar</strong> tu cita, puedes gestionarlo cómodamente desde <a href="${urlMisReservas}" style="color: #d97706; text-decoration: underline;">Mis Reservas</a> con hasta <strong>${limiteHoras} horas de anticipación</strong>.</li>
                  <li>Si tienes alguna consulta, puedes contactarte directamente con la barbería.</li>
                </ul>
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

  // 3. Fallback de Texto Plano
  let textoPago = '';
  if (esPagoTotal) {
    textoPago = `
DETALLE DEL PAGO:
- Precio Total: S/ ${formatearMonto(precioTotalNum)}
- Monto Pagado Online${medioPagoStr}: S/ ${formatearMonto(montoAbonadoNum)}
- Saldo Restante en Local: S/ 0.00
✓ SERVICIO PAGADO AL 100%: No tienes pagos pendientes en el local.
    `.trim();
  } else {
    textoPago = `
DETALLE DEL PAGO:
- Precio Total: S/ ${formatearMonto(precioTotalNum)}
- Monto Abonado Online${medioPagoStr}: S/ ${formatearMonto(montoAbonadoNum)}
- Saldo Restante en Local: S/ ${formatearMonto(saldoPendienteNum)}
⏳ El saldo pendiente de S/ ${formatearMonto(saldoPendienteNum)} se abonará en la barbería al terminar tu cita (Efectivo, Yape o Tarjeta).
    `.trim();
  }

  const contenido = `
¡Hola, ${datos.clienteNombre}!

Tu reserva en ${barberiaNombre} ha sido confirmada con éxito.

DETALLES DE TU CITA:
- Servicio: ${datos.servicioNombre} (${datos.servicioDuracionMinutos} min)
- Barbero: ${datos.peluqueroNombre}
- Fecha: ${fechaStr}
- Horario: ${horaInicioStr} - ${horaFinStr}
- Código de Reserva: #${codigoReservaCorto}

${textoPago}

INFORMACIÓN IMPORTANTE:
- Te sugerimos llegar con 5 a 10 minutos de anticipación.
- Puedes gestionar tu cita en línea desde: ${urlMisReservas}
- Cancelaciones y reprogramaciones disponibles hasta ${limiteHoras} horas antes de tu turno.

¡Te esperamos!
${barberiaNombre}
  `.trim();

  return {
    asunto,
    contenido,
    contenidoHtml,
  };
}
