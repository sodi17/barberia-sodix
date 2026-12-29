import { describe, it, expect } from 'vitest';
import {
  listarClavesPlantillasEmail,
  resolverPlantillaEmail,
} from './template-registry';

describe('template-registry (Plantillas desacopladas por barbería)', () => {
  const datosBase = {
    clienteNombre: 'Carlos Pérez',
    clienteEmail: 'carlos@test.com',
    reservaId: '12345678-1234-4123-8123-123456789abc',
    servicioNombre: 'Corte Clásico',
    servicioDuracionMinutos: 30,
    peluqueroNombre: 'Mateo Rojas',
    fechaHoraInicio: new Date('2026-12-30T15:00:00Z'),
    fechaHoraFin: new Date('2026-12-30T15:30:00Z'),
    precioTotal: 35,
    montoAbonado: 20,
    saldoPendiente: 15,
  };

  it('resuelve plantilla default si la clave no existe o es nula', () => {
    const p1 = resolverPlantillaEmail(null);
    const p2 = resolverPlantillaEmail('inexistente');
    expect(p1).toBe(p2);
    expect(p1.confirmacion(datosBase).contenidoHtml).toContain('Corte Clásico');
  });

  it('resuelve plantilla compacto y genera un comprobante distinto', () => {
    const compacto = resolverPlantillaEmail('compacto');
    const html = compacto.confirmacion(datosBase).contenidoHtml;
    expect(html).toContain('tu boleta resumen:');
    expect(html).toContain('S/ 15.00');
  });

  it('lista las plantillas registradas', () => {
    expect(listarClavesPlantillasEmail()).toEqual(
      expect.arrayContaining(['default', 'compacto']),
    );
  });
});
