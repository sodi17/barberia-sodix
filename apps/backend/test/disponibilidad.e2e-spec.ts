import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { DisponibilidadService } from '../src/horarios/disponibilidad.service';
import type { Database } from '../src/database/schema';

// Cargar .env de la raíz
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('DisponibilidadService Real PostgreSQL Integration Tests', () => {
  let db: Kysely<Database>;
  let service: DisponibilidadService;

  // IDs de datos de prueba
  let peluqueroId: string;
  let peluquero2Id: string;
  let clienteId: string;
  let servicioId: string;

  // Fechas de prueba (próximos lunes y martes)
  let lunesFuturo: string;
  let martesFuturo: string;

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL no está definida en .env');
    }

    db = new Kysely<Database>({
      dialect: new PostgresDialect({
        pool: new Pool({ connectionString }),
      }),
    });

    service = new DisponibilidadService(db);

    // Calcular próximo lunes y martes futuro
    const formatLocalDate = (date: Date) => {
      const yr = date.getFullYear();
      const mo = String(date.getMonth() + 1).padStart(2, '0');
      const da = String(date.getDate()).padStart(2, '0');
      return `${yr}-${mo}-${da}`;
    };

    const d = new Date();
    const diasHastaLunes = (1 + 7 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + diasHastaLunes);
    lunesFuturo = formatLocalDate(d);

    const dMartes = new Date(d);
    dMartes.setDate(dMartes.getDate() + 1);
    martesFuturo = formatLocalDate(dMartes);

    // 1. Crear Servicio de prueba (30 min, activo)
    const servicio = await db
      .insertInto('servicios')
      .values({
        nombre: 'Corte Prueba T-032',
        duracion_minutos: 30,
        precio: '40.00',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    servicioId = servicio.id;

    // 2. Crear Peluquero 1 de prueba
    const peluquero1 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test 1',
        email: 'peluquero1_t032@test.com',
        telefono: '911111111',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluqueroId = peluquero1.id;

    // 3. Crear Peluquero 2 de prueba (para modo agregación)
    const peluquero2 = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Peluquero Test 2',
        email: 'peluquero2_t032@test.com',
        telefono: '922222222',
        rol: 'PELUQUERO',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    peluquero2Id = peluquero2.id;

    // 4. Crear Cliente de prueba para reservas
    const cliente = await db
      .insertInto('usuarios')
      .values({
        nombre: 'Cliente Test T-032',
        email: 'cliente_t032@test.com',
        telefono: '933333333',
        rol: 'CLIENTE',
        activo: true,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    clienteId = cliente.id;

    // 5. Configurar Horario Laboral de Peluquero 1 para los Lunes (dia_semana = 1): 9-13 y 14-18
    await db
      .insertInto('horarios_laborales')
      .values([
        {
          peluquero_id: peluqueroId,
          dia_semana: 1, // Lunes
          hora_inicio: '09:00:00',
          hora_fin: '13:00:00',
        },
        {
          peluquero_id: peluqueroId,
          dia_semana: 1, // Lunes
          hora_inicio: '14:00:00',
          hora_fin: '18:00:00',
        },
        // También horario los martes para prueba de excepción global
        {
          peluquero_id: peluqueroId,
          dia_semana: 2, // Martes
          hora_inicio: '09:00:00',
          hora_fin: '13:00:00',
        },
      ])
      .execute();

    // Horario laboral Peluquero 2 los lunes: 10-15
    await db
      .insertInto('horarios_laborales')
      .values([
        {
          peluquero_id: peluquero2Id,
          dia_semana: 1, // Lunes
          hora_inicio: '10:00:00',
          hora_fin: '15:00:00',
        },
        {
          peluquero_id: peluquero2Id,
          dia_semana: 2, // Martes
          hora_inicio: '09:00:00',
          hora_fin: '13:00:00',
        },
      ])
      .execute();
  });

  afterAll(async () => {
    // 7. Limpieza total de los datos de prueba
    if (peluqueroId) {
      await db.deleteFrom('excepciones_horario').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('reservas').where('peluquero_id', '=', peluqueroId).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluqueroId).execute();
    }
    if (peluquero2Id) {
      await db.deleteFrom('excepciones_horario').where('peluquero_id', '=', peluquero2Id).execute();
      await db.deleteFrom('horarios_laborales').where('peluquero_id', '=', peluquero2Id).execute();
      await db.deleteFrom('reservas').where('peluquero_id', '=', peluquero2Id).execute();
      await db.deleteFrom('usuarios').where('id', '=', peluquero2Id).execute();
    }
    if (clienteId) {
      await db.deleteFrom('reservas').where('cliente_id', '=', clienteId).execute();
      await db.deleteFrom('usuarios').where('id', '=', clienteId).execute();
    }
    if (servicioId) {
      await db.deleteFrom('servicios').where('id', '=', servicioId).execute();
    }
    // Eliminar excepciones globales creadas durante las pruebas
    if (martesFuturo) {
      await db.deleteFrom('excepciones_horario').where('fecha', '=', martesFuturo as any).execute();
    }

    await db.destroy();
  });

  it('1. Consulta un lunes futuro sin reservas ni excepciones — confirma horario 9-13 y 14-18, granularidad 15m, sin almuerzo 13-14', async () => {
    const bloques = await service.obtenerDisponibilidad({
      servicioId,
      fecha: lunesFuturo,
      peluqueroId,
    });

    expect(bloques.length).toBeGreaterThan(0);

    // Primer bloque: 09:00 - 09:30
    expect(bloques[0]).toEqual({
      horaInicio: '09:00',
      horaFin: '09:30',
      peluquerosDisponibles: [peluqueroId],
    });

    // Segundo bloque (granularidad de 15m): 09:15 - 09:45
    expect(bloques[1]).toEqual({
      horaInicio: '09:15',
      horaFin: '09:45',
      peluquerosDisponibles: [peluqueroId],
    });

    // Último bloque antes de almuerzo: 12:30 - 13:00
    const slot1230 = bloques.find((b) => b.horaInicio === '12:30');
    expect(slot1230).toBeDefined();
    expect(slot1230?.horaFin).toBe('13:00');

    // Ningún bloque invade el almuerzo (13:00 - 14:00)
    const slot1245 = bloques.find((b) => b.horaInicio === '12:45');
    expect(slot1245).toBeUndefined(); // Terminaría 13:15
    const slot1300 = bloques.find((b) => b.horaInicio === '13:00');
    expect(slot1300).toBeUndefined();
    const slot1330 = bloques.find((b) => b.horaInicio === '13:30');
    expect(slot1330).toBeUndefined();

    // Primer bloque de la tarde: 14:00 - 14:30
    const slot1400 = bloques.find((b) => b.horaInicio === '14:00');
    expect(slot1400).toBeDefined();
    expect(slot1400?.horaFin).toBe('14:30');

    // Último bloque de la tarde: 17:30 - 18:00
    const slot1730 = bloques.find((b) => b.horaInicio === '17:30');
    expect(slot1730).toBeDefined();
    expect(slot1730?.horaFin).toBe('18:00');
  });

  it('2. Crea una reserva CONFIRMADA a las 10:00-10:30 — confirma que ese bloque y solapes desaparecen', async () => {
    const [y, m, d] = lunesFuturo.split('-').map(Number);
    const inicioReserva = new Date(y, m - 1, d, 10, 0, 0);
    const finReserva = new Date(y, m - 1, d, 10, 30, 0);

    const reserva = await db
      .insertInto('reservas')
      .values({
        cliente_id: clienteId,
        peluquero_id: peluqueroId,
        servicio_id: servicioId,
        fecha_hora_inicio: inicioReserva,
        fecha_hora_fin: finReserva,
        precio_snapshot: '40.00',
        duracion_snapshot_minutos: 30,
        estado: 'CONFIRMADA',
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    const bloques = await service.obtenerDisponibilidad({
      servicioId,
      fecha: lunesFuturo,
      peluqueroId,
    });

    // 09:30 - 10:00 debe estar disponible
    expect(bloques.find((b) => b.horaInicio === '09:30')).toBeDefined();

    // 09:45 (termina 10:15, solapa con 10:00-10:30) NO debe estar
    expect(bloques.find((b) => b.horaInicio === '09:45')).toBeUndefined();

    // 10:00 (reserva exacta) NO debe estar
    expect(bloques.find((b) => b.horaInicio === '10:00')).toBeUndefined();

    // 10:15 (termina 10:45, solapa con 10:00-10:30) NO debe estar
    expect(bloques.find((b) => b.horaInicio === '10:15')).toBeUndefined();

    // 10:30 - 11:00 debe estar disponible
    expect(bloques.find((b) => b.horaInicio === '10:30')).toBeDefined();

    // Limpiar la reserva para los siguientes tests
    await db.deleteFrom('reservas').where('id', '=', reserva.id).execute();
  });

  it('3. Crea una excepción CIERRE para ese peluquero ese día — confirma lista vacía', async () => {
    const excepcion = await db
      .insertInto('excepciones_horario')
      .values({
        peluquero_id: peluqueroId,
        fecha: lunesFuturo as any,
        tipo: 'CIERRE',
        motivo: 'Permiso médico',
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    const bloques = await service.obtenerDisponibilidad({
      servicioId,
      fecha: lunesFuturo,
      peluqueroId,
    });

    expect(bloques).toEqual([]);

    // Limpiar la excepción
    await db.deleteFrom('excepciones_horario').where('id', '=', excepcion.id).execute();
  });

  it('4. Crea una excepción GLOBAL CIERRE (peluquero_id NULL) para otro día — confirma que afecta a cualquier peluquero', async () => {
    const excepcionGlobal = await db
      .insertInto('excepciones_horario')
      .values({
        peluquero_id: null,
        fecha: martesFuturo as any,
        tipo: 'CIERRE',
        motivo: 'Feriado local por aniversario',
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    // Consultar peluquero 1
    const bloquesPeluquero1 = await service.obtenerDisponibilidad({
      servicioId,
      fecha: martesFuturo,
      peluqueroId,
    });
    expect(bloquesPeluquero1).toEqual([]);

    // Consultar peluquero 2
    const bloquesPeluquero2 = await service.obtenerDisponibilidad({
      servicioId,
      fecha: martesFuturo,
      peluqueroId: peluquero2Id,
    });
    expect(bloquesPeluquero2).toEqual([]);

    // Limpiar excepción global
    await db.deleteFrom('excepciones_horario').where('id', '=', excepcionGlobal.id).execute();
  });

  it('5. Consulta una fecha más allá de horizonte_maximo_dias — debe devolver vacío', async () => {
    // 90 días en el futuro (horizonte configurado es 60)
    const fechaLejana = new Date();
    fechaLejana.setDate(fechaLejana.getDate() + 90);
    const fechaLejanaStr = fechaLejana.toISOString().split('T')[0];

    const bloques = await service.obtenerDisponibilidad({
      servicioId,
      fecha: fechaLejanaStr,
      peluqueroId,
    });

    expect(bloques).toEqual([]);
  });

  it('6. Consulta sin peluqueroId (modo "cualquiera disponible") — confirma agregación de todos los peluqueros activos', async () => {
    // Peluquero 1: 09:00 - 13:00 y 14:00 - 18:00
    // Peluquero 2: 10:00 - 15:00
    const bloques = await service.obtenerDisponibilidad({
      servicioId,
      fecha: lunesFuturo,
      // Sin peluqueroId
    });

    expect(bloques.length).toBeGreaterThan(0);

    // A las 09:00 solo peluquero 1 trabaja
    const slot0900 = bloques.find((b) => b.horaInicio === '09:00');
    expect(slot0900).toBeDefined();
    expect(slot0900?.peluquerosDisponibles).toContain(peluqueroId);
    expect(slot0900?.peluquerosDisponibles).not.toContain(peluquero2Id);

    // A las 10:00 ambos peluqueros están disponibles
    const slot1000 = bloques.find((b) => b.horaInicio === '10:00');
    expect(slot1000).toBeDefined();
    expect(slot1000?.peluquerosDisponibles).toContain(peluqueroId);
    expect(slot1000?.peluquerosDisponibles).toContain(peluquero2Id);

    // A las 13:30 peluquero 1 está en almuerzo, pero peluquero 2 trabaja hasta las 15:00
    const slot1330 = bloques.find((b) => b.horaInicio === '13:30');
    expect(slot1330).toBeDefined();
    expect(slot1330?.peluquerosDisponibles).toContain(peluquero2Id);
    expect(slot1330?.peluquerosDisponibles).not.toContain(peluqueroId);
  });
});
