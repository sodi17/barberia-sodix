import { describe, it, expect } from 'vitest';
import { generarEmailCancelacionReserva } from './cancelacion-reserva.template';

describe('T-076: cancelacion-reserva.template Tests', () => {
  const baseDatos = {
    clienteNombre: 'José Soto',
    clienteEmail: 'sotodiaz17@gmail.com',
    reservaId: 'c4ce9c32-8b42-4bde-888f-a38dc6a21533',
    servicioNombre: 'Corte Clásico',
    servicioDuracionMinutos: 30,
    peluqueroNombre: 'Carlos Barber',
    fechaHoraInicio: '2026-09-28T15:00:00.000Z',
    fechaHoraFin: '2026-09-28T15:30:00.000Z',
    precioTotal: '35.00',
    montoAbonado: '35.00',
    montoReembolsado: '35.00',
    montoRetenido: '0.00',
    frontendUrl: 'https://barberiasodix.com',
  };

  it('genera plantilla de cancelación con reembolso total (100%)', () => {
    const res = generarEmailCancelacionReserva(baseDatos);

    expect(res.asunto).toContain('Confirmación de Cancelación y Reembolso');
    expect(res.asunto).toContain('#C4CE9C32');

    // Texto plano
    expect(res.contenido).toContain('REEMBOLSO TOTAL');
    expect(res.contenido).toContain('Monto Reembolsado a tu cuenta: S/ 35.00');
    expect(res.contenido).toContain('Penalización aplicada: S/ 0.00');

    // HTML
    expect(res.contenidoHtml).toContain('Cancelada — Reembolso Total Procesado');
    expect(res.contenidoHtml).toContain('S/ 35.00');
    expect(res.contenidoHtml).toContain('Devolución del 100% efectuada');
  });

  it('genera plantilla de cancelación con reembolso parcial (penalización tardía)', () => {
    const datosParcial = {
      ...baseDatos,
      montoAbonado: '50.00',
      montoReembolsado: '25.00',
      montoRetenido: '25.00',
      esTardia: true,
    };

    const res = generarEmailCancelacionReserva(datosParcial);

    expect(res.asunto).toContain('Reembolso Parcial');
    expect(res.contenido).toContain('REEMBOLSO PARCIAL');
    expect(res.contenido).toContain('Monto Reembolsado a tu cuenta: S/ 25.00');
    expect(res.contenido).toContain('Penalización retenida (Cancelación tardía): S/ 25.00');

    expect(res.contenidoHtml).toContain('Reembolso Parcial por Penalización Tardía');
    expect(res.contenidoHtml).toContain('Penalización retenida por cancelación tardía');
    expect(res.contenidoHtml).toContain('S/ 25.00');
  });

  it('genera plantilla de cancelación sin reembolso por retención total (100% tardía)', () => {
    const datosSinReembolso = {
      ...baseDatos,
      montoAbonado: '35.00',
      montoReembolsado: '0.00',
      montoRetenido: '35.00',
      esTardia: true,
    };

    const res = generarEmailCancelacionReserva(datosSinReembolso);

    expect(res.asunto).toContain('Cancelación de Reserva');
    expect(res.contenido).toContain('Monto Reembolsado: S/ 0.00');
    expect(res.contenido).toContain('Retención por cancelación tardía: S/ 35.00');

    expect(res.contenidoHtml).toContain('Reserva Cancelada (Sin Reembolso)');
    expect(res.contenidoHtml).toContain('Abono no reembolsable');
    expect(res.contenidoHtml).toContain('comunicarte directamente con la administración');
  });

  it('usa nombre y slug dinámicos para cancelación de otra barbería SaaS', () => {
    const res = generarEmailCancelacionReserva({
      ...baseDatos,
      barberiaNombre: 'Barbería Reyes',
      barberiaSlug: 'barberia-reyes',
    });

    expect(res.asunto).toContain('Barbería Reyes');
    expect(res.asunto).not.toContain('Sodix');
    expect(res.contenidoHtml).toContain('BARBERÍA REYES');
    expect(res.contenidoHtml).not.toContain('BARBERÍA SODIX');
    expect(res.contenido).toContain('https://barberiasodix.com/b/barberia-reyes/reservar');
    expect(res.contenidoHtml).toContain('https://barberiasodix.com/b/barberia-reyes/reservar');
  });
});
