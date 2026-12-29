import { describe, it, expect } from 'vitest';
import { generarEmailConfirmacionReserva } from './confirmacion-reserva.template';

describe('T-075: confirmacion-reserva.template Tests', () => {
  const baseDatos = {
    clienteNombre: 'José Soto',
    clienteEmail: 'sotodiaz17@gmail.com',
    reservaId: '8b48bbff-1dfc-4a43-8b15-9e54bd8a6366',
    servicioNombre: 'Corte Clásico & Barba',
    servicioDuracionMinutos: 45,
    peluqueroNombre: 'Carlos Barber',
    fechaHoraInicio: '2026-09-25T15:00:00.000Z',
    fechaHoraFin: '2026-09-25T15:45:00.000Z',
    precioTotal: '50.00',
    montoAbonado: '25.00',
    saldoPendiente: '25.00',
    medioPago: 'TARJETA',
    limiteCancelacionHoras: 2,
    frontendUrl: 'https://barberiasodix.com',
  };

  it('genera correctamente el correo con saldo pendiente parcial (> 0)', () => {
    const res = generarEmailConfirmacionReserva(baseDatos);

    expect(res.asunto).toContain('¡Tu cita en Barbería Sodix está confirmada!');
    expect(res.asunto).toContain('#8B48BBFF');

    // Contenido en texto plano
    expect(res.contenido).toContain('¡Hola, José Soto!');
    expect(res.contenido).toContain('Corte Clásico & Barba (45 min)');
    expect(res.contenido).toContain('Carlos Barber');
    expect(res.contenido).toContain('Precio Total: S/ 50.00');
    expect(res.contenido).toContain('Monto Abonado Online (TARJETA): S/ 25.00');
    expect(res.contenido).toContain('Saldo Restante en Local: S/ 25.00');
    expect(res.contenido).toContain('https://barberiasodix.com/mis-reservas');

    // Contenido en HTML
    expect(res.contenidoHtml).toContain('BARBERÍA SODIX');
    expect(res.contenidoHtml).toContain('José Soto');
    expect(res.contenidoHtml).toContain('Corte Clásico & Barba');
    expect(res.contenidoHtml).toContain('S/ 25.00');
    expect(res.contenidoHtml).toContain('Saldo restante en el local');
  });

  it('adapta el correo cuando el pago es al 100% (saldo pendiente 0)', () => {
    const datos100 = {
      ...baseDatos,
      precioTotal: 60,
      montoAbonado: 60,
      saldoPendiente: 0,
      medioPago: 'YAPE',
    };

    const res = generarEmailConfirmacionReserva(datos100);

    // Texto plano
    expect(res.contenido).toContain('✓ SERVICIO PAGADO AL 100%');
    expect(res.contenido).toContain('Monto Pagado Online (YAPE): S/ 60.00');
    expect(res.contenido).not.toContain('El saldo pendiente de');

    // HTML
    expect(res.contenidoHtml).toContain('SERVICIO PAGADO AL 100%');
    expect(res.contenidoHtml).toContain('Tu cita ya se encuentra totalmente cubierta');
    expect(res.contenidoHtml).not.toContain('Saldo restante en el local');
  });

  it('funciona cuando el abono se calculó por monto fijo o decimales flotantes', () => {
    const datosMontoFijo = {
      ...baseDatos,
      precioTotal: 35.0,
      montoAbonado: 15.0,
      saldoPendiente: 20.0,
    };

    const res = generarEmailConfirmacionReserva(datosMontoFijo);

    expect(res.contenido).toContain('Precio Total: S/ 35.00');
    expect(res.contenido).toContain('Monto Abonado Online (TARJETA): S/ 15.00');
    expect(res.contenido).toContain('Saldo Restante en Local: S/ 20.00');
  });

  it('usa nombre y slug dinámicos para otra barbería SaaS', () => {
    const res = generarEmailConfirmacionReserva({
      ...baseDatos,
      barberiaNombre: 'Barbería Reyes',
      barberiaSlug: 'barberia-reyes',
    });

    expect(res.asunto).toContain('Barbería Reyes');
    expect(res.asunto).not.toContain('Sodix');
    expect(res.contenidoHtml).toContain('BARBERÍA REYES');
    expect(res.contenidoHtml).not.toContain('BARBERÍA SODIX');
    expect(res.contenido).toContain('https://barberiasodix.com/b/barberia-reyes/mis-reservas');
    expect(res.contenidoHtml).toContain('https://barberiasodix.com/b/barberia-reyes/mis-reservas');
  });
});
